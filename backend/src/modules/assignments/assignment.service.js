import { sendTaskStatusUpdate } from '../../services/email.service.js';
import { issueCertificate } from '../certificates/certificate.service.js';
import Certificate from '../certificates/certificate.model.js';
import Enrollment from '../enrollments/enrollment.model.js';
import Internship from '../internships/internship.model.js';
import Student from '../../models/Student.js';
import FinalSubmission from './finalSubmission.model.js';
import Submission from './submission.model.js';
import Task from './task.model.js';

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const isValidHttpUrl = (value) => {
  if (!value) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

export const listTasks = async ({ programId } = {}) => {
  const filter = {};
  if (programId) {
    filter.programId = programId;
  }
  return Task.find(filter)
    .populate('programId', 'title domain duration')
    .sort({ weekNumber: 1, createdAt: 1 });
};

export const createTask = async (payload) => {
  const {
    programId,
    weekNumber,
    title,
    description = '',
    todoItems = [],
    timeManagement = '',
    instructions = '',
    resourceUrl = '',
    attachmentUrl = '',
    deadline = null,
    isRequired = true,
    isActive = true,
    maxMarks = 100,
  } = payload;

  if (!programId || !title || weekNumber === undefined) {
    throw createHttpError(400, 'programId, weekNumber, and title are required.');
  }

  const internship = await Internship.findById(programId);
  if (!internship) {
    throw createHttpError(404, 'Internship program not found.');
  }

  const parsedDeadline = deadline ? new Date(deadline) : null;
  if (deadline && Number.isNaN(parsedDeadline.getTime())) {
    throw createHttpError(400, 'Invalid deadline date.');
  }

  const resolvedResource = String(resourceUrl || attachmentUrl || '').trim();
  const normalizedTodos = Array.isArray(todoItems)
    ? todoItems.map((t) => String(t).trim()).filter(Boolean)
    : typeof todoItems === 'string'
      ? todoItems
          .split(/\r?\n/)
          .map((t) => t.trim())
          .filter(Boolean)
      : [];

  return Task.create({
    programId,
    weekNumber: Number(weekNumber),
    title: String(title).trim(),
    description: String(description || '').trim(),
    todoItems: normalizedTodos,
    timeManagement: String(timeManagement || '').trim(),
    instructions: String(instructions || description || '').trim(),
    resourceUrl: resolvedResource,
    attachmentUrl: resolvedResource,
    deadline: parsedDeadline,
    isRequired: Boolean(isRequired),
    isActive: Boolean(isActive),
    maxMarks: Number(maxMarks) || 100,
  });
};

export const updateTask = async (id, payload) => {
  const task = await Task.findById(id);
  if (!task) {
    throw createHttpError(404, 'Task not found.');
  }

  const fields = ['weekNumber', 'title', 'instructions', 'attachmentUrl', 'isRequired', 'maxMarks'];
  for (const field of fields) {
    if (payload[field] !== undefined) {
      task[field] = payload[field];
    }
  }
  if (payload.deadline !== undefined) {
    const parsed = payload.deadline ? new Date(payload.deadline) : null;
    if (payload.deadline && Number.isNaN(parsed.getTime())) {
      throw createHttpError(400, 'Invalid deadline date.');
    }
    task.deadline = parsed;
  }

  await task.save();
  return task;
};

export const deleteTask = async (id) => {
  const deleted = await Task.findByIdAndDelete(id);
  if (!deleted) {
    throw createHttpError(404, 'Task not found.');
  }
  await Submission.deleteMany({ taskId: id });
  return deleted;
};

const assertVerifiedStudentEnrollment = async (userId, programId) => {
  const enrollment = await Enrollment.findOne({
    user: userId,
    itemType: 'internship',
    internship: programId,
    status: { $ne: 'cancelled' },
  }).lean();

  if (!enrollment) {
    throw createHttpError(403, 'You are not enrolled in this internship.');
  }
  if (enrollment.paymentStatus !== 'verified') {
    throw createHttpError(
      403,
      'Your payment verification is pending. Tasks and submission will unlock once verified.',
    );
  }
  return enrollment;
};

export const getStudentTasks = async (user) => {
  const enrollments = await Enrollment.find({
    user: user._id,
    itemType: 'internship',
    internship: { $ne: null },
    status: { $ne: 'cancelled' },
  })
    .populate('internship', 'title domain duration')
    .sort({ createdAt: -1 });

  const programMap = new Map();
  const verifiedProgramIds = new Set();
  for (const enr of enrollments) {
    const pid = enr.internship?._id?.toString();
    if (!pid) continue;
    const isVerified = enr.paymentStatus === 'verified';
    if (isVerified) verifiedProgramIds.add(pid);
    if (!programMap.has(pid)) {
      programMap.set(pid, {
        enrollmentId: enr._id,
        enrollmentStatus: enr.status,
        paymentStatus: enr.paymentStatus,
        paymentVerified: isVerified,
        program: enr.internship,
      });
    }
  }

  const programIds = Array.from(verifiedProgramIds);
  if (programIds.length === 0) {
    return { programs: Array.from(programMap.values()), tasks: [] };
  }

  const [tasks, submissions] = await Promise.all([
    Task.find({ programId: { $in: programIds } })
      .populate('programId', 'title domain duration')
      .sort({ weekNumber: 1, createdAt: 1 })
      .lean(),
    Submission.find({ studentId: user._id })
      .populate('reviewedBy', 'name email role')
      .sort({ createdAt: -1 })
      .lean(),
  ]);

  const submissionsByTask = new Map();
  for (const sub of submissions) {
    const key = sub.taskId.toString();
    if (!submissionsByTask.has(key)) {
      submissionsByTask.set(key, []);
    }
    submissionsByTask.get(key).push(sub);
  }

  const enrichedTasks = tasks.map((task) => {
    const history = submissionsByTask.get(task._id.toString()) || [];
    const latestSubmission = history[0] || null;
    const programInfo = programMap.get(task.programId?._id?.toString()) || null;
    return {
      ...task,
      latestSubmission,
      submissions: history,
      enrollmentStatus: programInfo?.enrollmentStatus || 'pending',
      paymentStatus: programInfo?.paymentStatus || 'pending',
    };
  });

  return {
    programs: Array.from(programMap.values()),
    tasks: enrichedTasks,
  };
};

export const getStudentSubmissions = async (user) => {
  return Submission.find({ studentId: user._id })
    .populate({
      path: 'taskId',
      select: 'title weekNumber deadline maxMarks programId',
      populate: { path: 'programId', select: 'title domain' },
    })
    .populate('reviewedBy', 'name email role')
    .sort({ createdAt: -1 });
};

export const submitTask = async (taskId, payload, user) => {
  const githubUrl = String(payload.githubUrl || '').trim();
  const liveUrl = String(payload.liveUrl || '').trim();
  const fileUrl = String(payload.fileUrl || '').trim();

  if (!githubUrl && !liveUrl && !fileUrl) {
    throw createHttpError(
      400,
      'Please provide at least one link: GitHub URL, Live URL, or File URL.',
    );
  }

  if (!isValidHttpUrl(githubUrl) || !isValidHttpUrl(liveUrl) || !isValidHttpUrl(fileUrl)) {
    throw createHttpError(400, 'All submission URLs must start with http:// or https://.');
  }

  const task = await Task.findById(taskId);
  if (!task) {
    throw createHttpError(404, 'Task not found.');
  }

  await assertVerifiedStudentEnrollment(user._id, task.programId);

  const previousSubmissions = await Submission.find({
    taskId: task._id,
    studentId: user._id,
  })
    .sort({ createdAt: -1 })
    .lean();

  if (previousSubmissions[0]?.status === 'approved') {
    throw createHttpError(400, 'This task has already been approved and cannot be resubmitted.');
  }

  const attempt = previousSubmissions.length + 1;

  const submission = await Submission.create({
    taskId: task._id,
    studentId: user._id,
    githubUrl,
    liveUrl,
    fileUrl,
    status: 'pending',
    attempt,
  });

  return submission.populate('taskId', 'title weekNumber maxMarks');
};

export const listSubmissionsForReview = async ({ status, programId, taskId, search } = {}) => {
  const filter = {};
  if (status) filter.status = status;
  if (taskId) filter.taskId = taskId;

  const submissions = await Submission.find(filter)
    .populate({
      path: 'taskId',
      select: 'title weekNumber deadline maxMarks programId isRequired',
      populate: { path: 'programId', select: 'title domain' },
    })
    .populate('studentId', 'name email role')
    .populate('reviewedBy', 'name email role')
    .sort({ createdAt: -1 });

  const normalizedSearch = search ? search.trim().toLowerCase() : '';
  return submissions.filter((sub) => {
    if (programId && sub.taskId?.programId?._id?.toString() !== programId) {
      return false;
    }
    if (!normalizedSearch) return true;
    const studentName = sub.studentId?.name?.toLowerCase() || '';
    const studentEmail = sub.studentId?.email?.toLowerCase() || '';
    const taskTitle = sub.taskId?.title?.toLowerCase() || '';
    const programTitle = sub.taskId?.programId?.title?.toLowerCase() || '';
    return (
      studentName.includes(normalizedSearch) ||
      studentEmail.includes(normalizedSearch) ||
      taskTitle.includes(normalizedSearch) ||
      programTitle.includes(normalizedSearch)
    );
  });
};

export const reviewSubmission = async (submissionId, payload, reviewer) => {
  const { status, marks, feedback = '' } = payload;
  const allowedStatuses = ['approved', 'rejected', 'resubmit'];
  if (!allowedStatuses.includes(status)) {
    throw createHttpError(
      400,
      `Status must be one of: ${allowedStatuses.join(', ')}.`,
    );
  }

  const submission = await Submission.findById(submissionId).populate('taskId', 'maxMarks title');
  if (!submission) {
    throw createHttpError(404, 'Submission not found.');
  }

  if (marks !== undefined && marks !== '' && marks !== null) {
    const numericMarks = Number(marks);
    const maxMarks = submission.taskId?.maxMarks || 100;
    if (Number.isNaN(numericMarks) || numericMarks < 0 || numericMarks > maxMarks) {
      throw createHttpError(400, `Marks must be a number between 0 and ${maxMarks}.`);
    }
    submission.marks = numericMarks;
  }

  submission.status = status;
  submission.feedback = String(feedback || '').trim();
  submission.reviewedBy = reviewer._id;
  submission.reviewedAt = new Date();

  await submission.save();
  await submission.populate('studentId', 'name email');
  await submission.populate('reviewedBy', 'name email role');
  return submission;
};

// Gate used before issuing certificates for internship enrollments
export const checkEnrollmentTaskEligibility = async (enrollment) => {
  if (!enrollment || !enrollment.internship) {
    return { eligible: true, requiredCount: 0, approvedCount: 0, pendingTasks: [] };
  }

  const programId = enrollment.internship._id || enrollment.internship;
  const requiredTasks = await Task.find({ programId, isRequired: true })
    .sort({ weekNumber: 1, createdAt: 1 })
    .lean();

  if (requiredTasks.length === 0) {
    return { eligible: true, requiredCount: 0, approvedCount: 0, pendingTasks: [] };
  }

  let studentUserId = enrollment.user || null;
  if (!studentUserId && enrollment.email) {
    const user = await Student.findOne({ email: enrollment.email.toLowerCase() }).select('_id').lean();
    studentUserId = user?._id || null;
  }

  if (!studentUserId) {
    return {
      eligible: false,
      requiredCount: requiredTasks.length,
      approvedCount: 0,
      pendingTasks: requiredTasks.map((t) => `Week ${t.weekNumber}: ${t.title}`),
    };
  }

  const approvedSubmissions = await Submission.find({
    studentId: studentUserId,
    taskId: { $in: requiredTasks.map((t) => t._id) },
    status: 'approved',
  })
    .select('taskId')
    .lean();

  const approvedTaskIds = new Set(approvedSubmissions.map((s) => s.taskId.toString()));
  const pendingTasks = requiredTasks
    .filter((t) => !approvedTaskIds.has(t._id.toString()))
    .map((t) => `Week ${t.weekNumber}: ${t.title}`);

  return {
    eligible: pendingTasks.length === 0,
    requiredCount: requiredTasks.length,
    approvedCount: requiredTasks.length - pendingTasks.length,
    pendingTasks,
  };
};

// ---------------- WEEK-BASED MANUAL TASK MANAGEMENT ----------------
const normalizeTodosList = (todoItems) => {
  if (Array.isArray(todoItems)) {
    return todoItems.map((t) => String(t).trim()).filter(Boolean);
  }
  if (typeof todoItems === 'string') {
    return todoItems
      .split(/\r?\n/)
      .map((t) => t.trim())
      .filter(Boolean);
  }
  return [];
};

export const getWeeklyTasksForProgram = async (programId, user = null) => {
  const internship = await Internship.findById(programId).populate('categoryId', 'name slug');
  if (!internship) throw createHttpError(404, 'Internship program not found.');

  if (user && user.role === 'student') {
    await assertVerifiedStudentEnrollment(user._id, internship._id);
  }

  const durationWeeks = Math.max(1, Number(internship.durationWeeks) || 4);
  const savedTasks = await Task.find({ programId: internship._id })
    .sort({ weekNumber: 1, createdAt: 1 })
    .lean();

  const byWeek = new Map();
  for (const t of savedTasks) {
    if (!byWeek.has(t.weekNumber)) byWeek.set(t.weekNumber, t);
  }

  const weeks = [];
  for (let week = 1; week <= durationWeeks; week += 1) {
    const existing = byWeek.get(week);
    weeks.push({
      _id: existing?._id || null,
      weekNumber: week,
      title: existing?.title || '',
      description: existing?.description || existing?.instructions || '',
      todoItems: existing?.todoItems || [],
      timeManagement: existing?.timeManagement || '',
      resourceUrl: existing?.resourceUrl || existing?.attachmentUrl || '',
      isActive: existing ? existing.isActive !== false : true,
    });
  }

  return { internship, durationWeeks, weeks };
};

export const saveWeeklyTasksForProgram = async (programId, weeksPayload = []) => {
  const internship = await Internship.findById(programId);
  if (!internship) throw createHttpError(404, 'Internship program not found.');

  if (!Array.isArray(weeksPayload)) {
    throw createHttpError(400, 'weeks array is required.');
  }

  const durationWeeks = Math.max(1, Number(internship.durationWeeks) || 4);

  for (const row of weeksPayload) {
    const weekNum = Number(row.weekNumber);
    if (Number.isNaN(weekNum) || weekNum < 1 || weekNum > durationWeeks) {
      continue;
    }

    const title = String(row.title || '').trim();
    const description = String(row.description || '').trim();
    const todoItems = normalizeTodosList(row.todoItems);
    const timeManagement = String(row.timeManagement || '').trim();
    const resourceUrl = String(row.resourceUrl || '').trim();
    const isActive = row.isActive !== undefined ? Boolean(row.isActive) : true;

    if (!isValidHttpUrl(resourceUrl)) {
      throw createHttpError(400, `Week ${weekNum}: Resource URL must start with http:// or https://.`);
    }

    if (!title && !description && todoItems.length === 0 && !timeManagement && !resourceUrl) {
      continue;
    }

    const resolvedTitle = title || `Week ${weekNum} Milestone`;

    await Task.findOneAndUpdate(
      { programId: internship._id, weekNumber: weekNum },
      {
        programId: internship._id,
        weekNumber: weekNum,
        title: resolvedTitle,
        description,
        todoItems,
        timeManagement,
        instructions: description || resolvedTitle,
        resourceUrl,
        attachmentUrl: resourceUrl,
        isActive,
        isRequired: true,
      },
      { upsert: true, new: true, runValidators: true },
    );
  }

  return getWeeklyTasksForProgram(programId);
};

// ---------------- STUDENT WORKSPACE & FINAL LINKEDIN SUBMISSION ----------------
const buildEnrollmentWorkspaces = async (enrollments) => {
  if (!enrollments || enrollments.length === 0) return [];

  const internshipIds = [
    ...new Set(enrollments.map((e) => e.internship?._id?.toString()).filter(Boolean)),
  ];
  const enrollmentIds = enrollments.map((e) => e._id);

  const [allTasks, finalSubmissions, certificates] = await Promise.all([
    Task.find({ programId: { $in: internshipIds }, isActive: { $ne: false } })
      .sort({ weekNumber: 1, createdAt: 1 })
      .lean(),
    FinalSubmission.find({ enrollmentId: { $in: enrollmentIds } })
      .populate('reviewedBy', 'name email role')
      .lean(),
    Certificate.find({ enrollmentId: { $in: enrollmentIds }, status: 'valid' }).lean(),
  ]);

  const tasksByProgram = new Map();
  for (const t of allTasks) {
    const key = t.programId.toString();
    if (!tasksByProgram.has(key)) tasksByProgram.set(key, []);
    tasksByProgram.get(key).push(t);
  }

  const finalSubByEnrollment = new Map();
  for (const fs of finalSubmissions) {
    finalSubByEnrollment.set(fs.enrollmentId.toString(), fs);
  }

  const certByEnrollment = new Map();
  for (const c of certificates) {
    if (c.enrollmentId) certByEnrollment.set(c.enrollmentId.toString(), c);
  }

  return enrollments.map((enr) => {
    const durationWeeks = Math.max(1, Number(enr.internship?.durationWeeks) || 4);
    const progTasks = tasksByProgram.get(enr.internship?._id?.toString() || '') || [];
    const byWeek = new Map(progTasks.map((t) => [t.weekNumber, t]));

    const isPaymentVerified = enr.paymentStatus === 'verified';
    const weeks = [];
    if (isPaymentVerified) {
      for (let w = 1; w <= durationWeeks; w += 1) {
        const task = byWeek.get(w);
        weeks.push({
          weekNumber: w,
          title: task?.title || '',
          description: task?.description || task?.instructions || '',
          todoItems: task?.todoItems || [],
          timeManagement: task?.timeManagement || '',
          resourceUrl: task?.resourceUrl || task?.attachmentUrl || '',
          isAssigned: Boolean(task),
        });
      }
    }

    const isIssued = enr.certificateStatus === 'issued';
    const cert = isIssued ? certByEnrollment.get(enr._id.toString()) || null : null;

    return {
      enrollmentId: enr._id,
      fullName: enr.fullName,
      status: enr.status,
      paymentStatus: enr.paymentStatus,
      paymentVerified: isPaymentVerified,
      certificateStatus: enr.certificateStatus || 'locked',
      internship: enr.internship,
      durationWeeks,
      weeks,
      finalSubmission: finalSubByEnrollment.get(enr._id.toString()) || null,
      certificate: cert,
    };
  });
};

export const getStudentInternshipWorkspace = async (user) => {
  const enrollments = await Enrollment.find({
    user: user._id,
    itemType: 'internship',
    internship: { $ne: null },
    status: { $ne: 'cancelled' },
  })
    .populate({
      path: 'internship',
      select: 'title domain categoryId categorySlug duration durationWeeks fee syllabus',
      populate: { path: 'categoryId', select: 'name slug' },
    })
    .sort({ createdAt: -1 })
    .lean();

  const workspace = await buildEnrollmentWorkspaces(enrollments);
  return { enrollments: workspace };
};

export const getSingleStudentInternshipWorkspace = async (user, idParam) => {
  const cleanId = String(idParam || '').trim();
  if (!/^[0-9a-f]{24}$/i.test(cleanId)) {
    throw createHttpError(403, 'You are not authorized to view this internship.');
  }

  let enrollment = await Enrollment.findOne({
    _id: cleanId,
    itemType: 'internship',
    status: { $ne: 'cancelled' },
  })
    .populate({
      path: 'internship',
      select: 'title domain categoryId categorySlug duration durationWeeks fee syllabus',
      populate: { path: 'categoryId', select: 'name slug' },
    })
    .lean();

  if (!enrollment) {
    enrollment = await Enrollment.findOne({
      internship: cleanId,
      user: user._id,
      itemType: 'internship',
      status: { $ne: 'cancelled' },
    })
      .populate({
        path: 'internship',
        select: 'title domain categoryId categorySlug duration durationWeeks fee syllabus',
        populate: { path: 'categoryId', select: 'name slug' },
      })
      .lean();
  }

  if (!enrollment || !enrollment.user || enrollment.user.toString() !== user._id.toString()) {
    throw createHttpError(403, 'You are not authorized to view this internship.');
  }

  const [workspace] = await buildEnrollmentWorkspaces([enrollment]);
  return { workspace };
};

export const submitFinalLinkedInProof = async (payload, user) => {
  const {
    enrollmentId,
    weeklyLinks = [],
    githubUrl = '',
    offerLetterPostUrl = '',
    liveDemoUrl = '',
    notes = '',
  } = payload;

  if (!enrollmentId) throw createHttpError(400, 'enrollmentId is required.');

  const enrollment = await Enrollment.findById(enrollmentId).populate('internship');
  if (!enrollment || enrollment.itemType !== 'internship' || !enrollment.internship) {
    throw createHttpError(404, 'Internship enrollment not found.');
  }

  const isOwner = Boolean(enrollment.user && enrollment.user.toString() === user._id.toString());
  if (!isOwner) {
    throw createHttpError(403, 'You can only submit tasks for your own enrollment.');
  }

  if (enrollment.paymentStatus !== 'verified') {
    throw createHttpError(
      403,
      'Your payment verification is pending. Tasks and submission will unlock once verified.',
    );
  }

  const durationWeeks = Math.max(1, Number(enrollment.internship.durationWeeks) || 4);

  if (!Array.isArray(weeklyLinks) || weeklyLinks.length < durationWeeks) {
    throw createHttpError(
      400,
      `Please provide all ${durationWeeks} weekly LinkedIn Post/Video/Image URLs.`,
    );
  }

  const linkMap = new Map();
  for (const item of weeklyLinks) {
    const wk = Number(item.weekNumber);
    const url = String(item.linkedinUrl || '').trim();
    if (!Number.isNaN(wk) && wk >= 1 && wk <= durationWeeks) {
      linkMap.set(wk, url);
    }
  }

  const normalizedLinks = [];
  for (let w = 1; w <= durationWeeks; w += 1) {
    const url = linkMap.get(w) || '';
    if (!url || !isValidHttpUrl(url)) {
      throw createHttpError(
        400,
        `Week ${w}: Please enter a valid LinkedIn or web URL starting with http:// or https://.`,
      );
    }
    normalizedLinks.push({ weekNumber: w, linkedinUrl: url });
  }

  const normalizeUrlKey = (rawUrl) => {
    try {
      const parsed = new URL(String(rawUrl || '').trim());
      const cleanPath =
        parsed.pathname.length > 1 ? parsed.pathname.replace(/\/+$/, '') : parsed.pathname;
      return `${parsed.protocol.toLowerCase()}//${parsed.hostname.toLowerCase()}${cleanPath}${parsed.search}`;
    } catch {
      return String(rawUrl || '').trim().toLowerCase().replace(/\/+$/, '');
    }
  };

  const isLinkedInOrShortUrl = (rawUrl) => {
    try {
      const parsed = new URL(String(rawUrl || '').trim());
      if (!['http:', 'https:'].includes(parsed.protocol)) return false;
      const host = parsed.hostname.toLowerCase();
      return (
        host === 'linkedin.com' ||
        host.endsWith('.linkedin.com') ||
        host === 'lnkd.in' ||
        host.endsWith('.lnkd.in')
      );
    } catch {
      return false;
    }
  };

  const cleanOfferLetterPostUrl = String(offerLetterPostUrl || liveDemoUrl || '').trim();
  if (!cleanOfferLetterPostUrl || !isLinkedInOrShortUrl(cleanOfferLetterPostUrl)) {
    throw createHttpError(
      400,
      'Please enter a valid Offer Letter LinkedIn Post Link (e.g., https://www.linkedin.com/posts/... or https://lnkd.in/...).',
    );
  }

  // Enforce unique link per task (Offer Letter link + all weekly links must be distinct)
  const seenUrls = new Set([normalizeUrlKey(cleanOfferLetterPostUrl)]);
  for (const item of normalizedLinks) {
    const key = normalizeUrlKey(item.linkedinUrl);
    if (seenUrls.has(key)) {
      throw createHttpError(
        400,
        'You cannot use the same link for multiple tasks. Please submit a unique LinkedIn post link for this task.',
      );
    }
    seenUrls.add(key);
  }

  const cleanGithub = String(githubUrl || '').trim();
  if (!isValidHttpUrl(cleanGithub)) {
    throw createHttpError(400, 'Optional GitHub URL must start with http:// or https://.');
  }

  const existing = await FinalSubmission.findOne({ enrollmentId: enrollment._id });
  if (existing) {
    if (existing.status === 'approved') {
      throw createHttpError(403, 'Your final submission is already approved and locked.');
    }
    // Editable until approved (both pending_review and changes_requested)
    existing.weeklyLinks = normalizedLinks;
    existing.githubUrl = cleanGithub;
    existing.offerLetterPostUrl = cleanOfferLetterPostUrl;
    existing.notes = String(notes || '').trim();
    existing.status = 'pending_review';
    existing.feedback = '';
    existing.adminFeedback = '';
    existing.submittedAt = new Date();
    await existing.save();
    return existing;
  }

  return FinalSubmission.create({
    enrollmentId: enrollment._id,
    internshipId: enrollment.internship._id,
    studentId: user._id,
    weeklyLinks: normalizedLinks,
    githubUrl: cleanGithub,
    offerLetterPostUrl: cleanOfferLetterPostUrl,
    notes: String(notes || '').trim(),
    status: 'pending_review',
    submittedAt: new Date(),
  });
};

// ---------------- FINAL SUBMISSION REVIEW QUEUE ----------------
export const listFinalSubmissions = async ({ status, programId, search } = {}) => {
  const filter = {};
  if (status && status !== 'all') filter.status = status;
  if (programId) filter.internshipId = programId;

  const list = await FinalSubmission.find(filter)
    .populate('studentId', 'name email phone')
    .populate('internshipId', 'title domain duration durationWeeks')
    .populate('enrollmentId', 'fullName email status certificateStatus paymentStatus')
    .populate('reviewedBy', 'name email role')
    .sort({ submittedAt: -1 });

  const q = search ? search.trim().toLowerCase() : '';
  if (!q) return list;

  return list.filter((sub) => {
    const sName = sub.studentId?.name?.toLowerCase() || '';
    const sEmail = sub.studentId?.email?.toLowerCase() || '';
    const pTitle = sub.internshipId?.title?.toLowerCase() || '';
    return sName.includes(q) || sEmail.includes(q) || pTitle.includes(q);
  });
};

export const approveFinalSubmission = async (submissionId, reviewer) => {
  const submission = await FinalSubmission.findById(submissionId).populate('enrollmentId');
  if (!submission) throw createHttpError(404, 'Final submission not found.');

  const enrollment = await Enrollment.findById(
    submission.enrollmentId?._id || submission.enrollmentId,
  )
    .populate('internship', 'domain title duration durationWeeks')
    .populate('user', 'name');

  if (!enrollment) throw createHttpError(404, 'Linked enrollment not found.');

  submission.status = 'approved';
  submission.feedback = '';
  submission.adminFeedback = '';
  submission.reviewedBy = reviewer._id;
  submission.reviewedAt = new Date();

  enrollment.certificateStatus = 'issued';
  enrollment.status = 'completed';
  enrollment.serviceDelivered = true;
  enrollment.deliveryStatus = 'delivered';
  enrollment.deliveredAt = new Date();
  await submission.save();
  await enrollment.save();

  let existingCert = await Certificate.findOne({
    enrollmentId: enrollment._id,
    status: 'valid',
  });
  let verifyUrl = '';

  if (!existingCert) {
    const issued = await issueCertificate(
      {
        enrollmentId: enrollment._id,
        studentName: enrollment.certificateName || enrollment.fullName || enrollment.user?.name,
        githubUrl: submission.githubUrl || enrollment.portfolioUrl || '',
        forceOverride: true,
      },
      reviewer,
    );
    existingCert = issued.certificate;
    verifyUrl = issued.verifyUrl;
  } else if (!enrollment.certificateSentAt && enrollment.email) {
    const { computeOfferDates, generateCertificatePdf } = await import('../../../utils/generateCertificate.js');
    const { sendCertificateIssued } = await import('../../services/email.service.js');
    const verificationDate = enrollment.verifiedAt || enrollment.offerLetterIssuedAt || existingCert.issueDate || new Date();
    const dates = computeOfferDates({
      verifiedAt: verificationDate,
      issuedAt: existingCert.issueDate || verificationDate,
      issueDate: existingCert.issueDate || verificationDate,
      startDate: enrollment.offerStartDate,
      endDate: enrollment.offerEndDate,
      durationWeeks: enrollment.internship?.durationWeeks,
      durationText: enrollment.internship?.duration,
    });
    let pdfBuffer = null;
    try {
      pdfBuffer = await generateCertificatePdf({
        studentName:
          enrollment.certificateName ||
          enrollment.fullName ||
          existingCert.studentName ||
          enrollment.user?.name,
        internshipTitle: existingCert.programTitle || enrollment.internship?.title || enrollment.itemTitle,
        certificateId: existingCert.certId,
        issueDate: dates.issueDate,
        startDate: dates.startDate,
        endDate: dates.endDate,
        duration: dates.duration,
      });
    } catch {
      pdfBuffer = null;
    }
    enrollment.certificateSentAt = new Date();
    await enrollment.save();
    sendCertificateIssued({
      to: enrollment.email,
      fullName: existingCert.studentName,
      programTitle: existingCert.programTitle,
      domain: existingCert.domain,
      certId: existingCert.certId,
      pdfBuffer,
    }).catch(() => {});
  }

  sendTaskStatusUpdate({
    to: enrollment.email,
    fullName: enrollment.fullName,
    programTitle: enrollment.internship?.title || enrollment.itemTitle,
    status: 'approved',
  }).catch(() => {});

  return {
    submission,
    certificate: existingCert,
    verifyUrl,
  };
};

export const requestFinalSubmissionChanges = async (submissionId, feedback, reviewer) => {
  const cleanFeedback = String(feedback || '').trim();
  if (!cleanFeedback) {
    throw createHttpError(400, 'Feedback message is required when requesting changes.');
  }

  const submission = await FinalSubmission.findById(submissionId);
  if (!submission) throw createHttpError(404, 'Final submission not found.');

  submission.status = 'changes_requested';
  submission.feedback = cleanFeedback;
  submission.adminFeedback = cleanFeedback;
  submission.reviewedBy = reviewer._id;
  submission.reviewedAt = new Date();
  await submission.save();

  const updatedEnrollment = await Enrollment.findByIdAndUpdate(
    submission.enrollmentId,
    { certificateStatus: 'locked' },
    { new: true },
  );

  if (updatedEnrollment?.email) {
    sendTaskStatusUpdate({
      to: updatedEnrollment.email,
      fullName: updatedEnrollment.fullName,
      programTitle: updatedEnrollment.itemTitle,
      status: 'changes_requested',
      feedback: cleanFeedback,
    }).catch(() => {});
  }

  return submission.populate('reviewedBy', 'name email role');
};
