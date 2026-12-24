import crypto from 'crypto';
import PDFDocument from 'pdfkit';
import { env } from '../../config/env.js';
import { BRAND_NAME } from '../../constants/brand.js';
import { sendVerificationOtp } from '../../services/email.service.js';
import { sanitizeUser } from '../auth/auth.service.js';
import Submission from '../assignments/submission.model.js';
import Certificate from '../certificates/certificate.model.js';
import Enrollment from '../enrollments/enrollment.model.js';
import Ticket from '../tickets/ticket.model.js';
import {
  attachRoleToDoc,
  ensureEmailUniqueAcrossRoles,
  findAccountByIdAndRole,
} from './userLookup.js';

const OTP_TTL_MS = 10 * 60 * 1000;
const EMAIL_REGEX = /^\S+@\S+\.\S+$/;

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const generateOtp = () => String(crypto.randomInt(100000, 999999));
const hashOtp = (otp) => crypto.createHash('sha256').update(String(otp)).digest('hex');

const isValidOptionalHttpUrl = (value) => {
  if (!value) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

export const updateProfile = async (userId, payload) => {
  const found = await findAccountByIdAndRole(userId);
  if (!found) throw createHttpError(404, 'User not found.');
  const { doc: user, role } = found;

  if (payload.name !== undefined) {
    const trimmed = String(payload.name).trim();
    if (trimmed.length < 2) throw createHttpError(400, 'Name must be at least 2 characters.');
    user.name = trimmed;
  }

  if (payload.profilePicture !== undefined) {
    const pic = String(payload.profilePicture).trim();
    if (!isValidOptionalHttpUrl(pic)) {
      throw createHttpError(400, 'Profile picture URL must start with http:// or https://.');
    }
    user.profilePicture = pic;
  }

  if (payload.address !== undefined) {
    user.address = String(payload.address).trim();
  }

  if (payload.academic && typeof payload.academic === 'object') {
    const keys = ['college', 'university', 'degree', 'branch', 'currentYear', 'graduationYear'];
    for (const key of keys) {
      if (payload.academic[key] !== undefined) {
        user.academic[key] = String(payload.academic[key]).trim();
      }
    }
  }

  if (payload.socials && typeof payload.socials === 'object') {
    for (const key of ['githubUrl', 'linkedinUrl', 'portfolioUrl']) {
      if (payload.socials[key] !== undefined) {
        const val = String(payload.socials[key]).trim();
        if (!isValidOptionalHttpUrl(val)) {
          throw createHttpError(400, `${key} must start with http:// or https://.`);
        }
        user.socials[key] = val;
      }
    }
  }

  await user.save();
  return sanitizeUser(attachRoleToDoc(user, role));
};

export const updatePreferences = async (userId, payload) => {
  const found = await findAccountByIdAndRole(userId);
  if (!found) throw createHttpError(404, 'User not found.');
  const { doc: user, role } = found;

  if (payload.notificationPreferences && typeof payload.notificationPreferences === 'object') {
    for (const key of ['emailUpdates', 'taskReminders', 'paymentAlerts', 'marketingEmails']) {
      if (typeof payload.notificationPreferences[key] === 'boolean') {
        user.notificationPreferences[key] = payload.notificationPreferences[key];
      }
    }
  }

  if (payload.privacySettings && typeof payload.privacySettings === 'object') {
    for (const key of ['showGithubOnCertificate', 'showProfileToMentors']) {
      if (typeof payload.privacySettings[key] === 'boolean') {
        user.privacySettings[key] = payload.privacySettings[key];
      }
    }
  }

  await user.save();
  return sanitizeUser(attachRoleToDoc(user, role));
};

export const requestEmailChange = async (userId, rawNewEmail) => {
  const newEmail = String(rawNewEmail || '').trim().toLowerCase();
  if (!EMAIL_REGEX.test(newEmail)) {
    throw createHttpError(400, 'Please enter a valid new email address.');
  }

  const found = await findAccountByIdAndRole(userId);
  if (!found) throw createHttpError(404, 'User not found.');
  const { doc: user, role } = found;
  if (user.email === newEmail) {
    throw createHttpError(400, 'New email must be different from your current email.');
  }

  await ensureEmailUniqueAcrossRoles(newEmail, { excludeId: user._id, excludeRole: role });

  const otp = generateOtp();
  user.pendingEmailChange = {
    email: newEmail,
    otpHash: hashOtp(otp),
    expiresAt: new Date(Date.now() + OTP_TTL_MS),
  };
  await user.save();

  const emailResult = await sendVerificationOtp({
    to: newEmail,
    fullName: user.name,
    otp,
    purpose: 'email change',
  });

  return {
    message: emailResult.sent
      ? `Verification code sent to ${newEmail}.`
      : `Verification code generated for ${newEmail}.`,
    pendingEmail: newEmail,
    ...(env.nodeEnv !== 'production' && !emailResult.sent ? { devOtpPreview: otp } : {}),
  };
};

export const confirmEmailChange = async (userId, rawOtp) => {
  const otp = String(rawOtp || '').trim();
  if (!/^\d{6}$/.test(otp)) {
    throw createHttpError(400, 'Please enter the 6-digit verification code.');
  }

  const found = await findAccountByIdAndRole(userId, null, {
    select: '+pendingEmailChange.otpHash',
  });
  if (!found) throw createHttpError(404, 'User not found.');
  const { doc: user, role } = found;

  const pending = user.pendingEmailChange;
  if (!pending?.email || !pending.otpHash || !pending.expiresAt) {
    throw createHttpError(400, 'No pending email change request found.');
  }
  if (new Date(pending.expiresAt).getTime() < Date.now()) {
    user.pendingEmailChange = { email: '', otpHash: '', expiresAt: null };
    await user.save();
    throw createHttpError(400, 'Verification code has expired. Please request a new one.');
  }
  if (hashOtp(otp) !== pending.otpHash) {
    throw createHttpError(400, 'Invalid verification code.');
  }

  user.email = pending.email;
  user.pendingEmailChange = { email: '', otpHash: '', expiresAt: null };
  await user.save();
  return sanitizeUser(attachRoleToDoc(user, role));
};

export const requestPhoneChange = async (userId, rawNewPhone) => {
  const newPhone = String(rawNewPhone || '').trim();
  if (newPhone.length < 7 || newPhone.length > 20) {
    throw createHttpError(400, 'Please enter a valid mobile number (7–20 characters).');
  }

  const found = await findAccountByIdAndRole(userId);
  if (!found) throw createHttpError(404, 'User not found.');
  const { doc: user } = found;

  const otp = generateOtp();
  user.pendingPhoneChange = {
    phone: newPhone,
    otpHash: hashOtp(otp),
    expiresAt: new Date(Date.now() + OTP_TTL_MS),
  };
  await user.save();

  const emailResult = await sendVerificationOtp({
    to: user.email,
    fullName: user.name,
    otp,
    purpose: `mobile number change (${newPhone})`,
  });

  return {
    message: emailResult.sent
      ? `Verification code sent to your email (${user.email}) to confirm ${newPhone}.`
      : `Verification code generated for mobile change to ${newPhone}.`,
    pendingPhone: newPhone,
    ...(env.nodeEnv !== 'production' && !emailResult.sent ? { devOtpPreview: otp } : {}),
  };
};

export const confirmPhoneChange = async (userId, rawOtp) => {
  const otp = String(rawOtp || '').trim();
  if (!/^\d{6}$/.test(otp)) {
    throw createHttpError(400, 'Please enter the 6-digit verification code.');
  }

  const found = await findAccountByIdAndRole(userId, null, {
    select: '+pendingPhoneChange.otpHash',
  });
  if (!found) throw createHttpError(404, 'User not found.');
  const { doc: user, role } = found;

  const pending = user.pendingPhoneChange;
  if (!pending?.phone || !pending.otpHash || !pending.expiresAt) {
    throw createHttpError(400, 'No pending mobile number change request found.');
  }
  if (new Date(pending.expiresAt).getTime() < Date.now()) {
    user.pendingPhoneChange = { phone: '', otpHash: '', expiresAt: null };
    await user.save();
    throw createHttpError(400, 'Verification code has expired. Please request a new one.');
  }
  if (hashOtp(otp) !== pending.otpHash) {
    throw createHttpError(400, 'Invalid verification code.');
  }

  user.phone = pending.phone;
  user.pendingPhoneChange = { phone: '', otpHash: '', expiresAt: null };
  await user.save();
  return sanitizeUser(attachRoleToDoc(user, role));
};

export const submitAccountRequest = async (userId, { type, reason = '' }) => {
  const found = await findAccountByIdAndRole(userId);
  if (!found) throw createHttpError(404, 'User not found.');
  const { doc: user, role } = found;

  if (type === 'cancel') {
    user.accountStatus = 'active';
    user.accountRequestReason = '';
    user.accountRequestedAt = null;
  } else if (type === 'deactivate') {
    user.accountStatus = 'deactivation_requested';
    user.accountRequestReason = String(reason).trim();
    user.accountRequestedAt = new Date();
  } else if (type === 'delete') {
    user.accountStatus = 'deletion_requested';
    user.accountRequestReason = String(reason).trim();
    user.accountRequestedAt = new Date();
  } else {
    throw createHttpError(400, 'Request type must be "deactivate", "delete", or "cancel".');
  }

  await user.save();
  return sanitizeUser(attachRoleToDoc(user, role));
};

export const collectPersonalData = async (userId) => {
  const found = await findAccountByIdAndRole(userId);
  if (!found) throw createHttpError(404, 'User not found.');
  const { doc: user, role } = found;
  attachRoleToDoc(user, role);

  const [enrollments, submissions, certificates, tickets] = await Promise.all([
    Enrollment.find({ $or: [{ user: user._id }, { email: user.email }] })
      .sort({ createdAt: -1 })
      .lean(),
    Submission.find({ studentId: user._id })
      .populate('taskId', 'title weekNumber')
      .sort({ createdAt: -1 })
      .lean(),
    Certificate.find({
      enrollmentId: {
        $in: (
          await Enrollment.find({ $or: [{ user: user._id }, { email: user.email }] })
            .select('_id')
            .lean()
        ).map((e) => e._id),
      },
    })
      .select('certId studentName domain programTitle issueDate status githubUrl')
      .lean(),
    Ticket.find({ userId: user._id }).sort({ createdAt: -1 }).lean(),
  ]);

  return {
    exportedAt: new Date().toISOString(),
    profile: sanitizeUser(user),
    enrollments: enrollments.map((e) => ({
      id: e._id,
      itemTitle: e.itemTitle,
      itemType: e.itemType,
      amount: e.amount,
      paymentStatus: e.paymentStatus,
      status: e.status,
      createdAt: e.createdAt,
    })),
    submissions: submissions.map((s) => ({
      id: s._id,
      task: s.taskId?.title || '',
      weekNumber: s.taskId?.weekNumber || null,
      attempt: s.attempt,
      status: s.status,
      marks: s.marks,
      feedback: s.feedback,
      githubUrl: s.githubUrl,
      liveUrl: s.liveUrl,
      createdAt: s.createdAt,
    })),
    certificates,
    tickets: tickets.map((t) => ({
      ticketNumber: t.ticketNumber,
      subject: t.subject,
      category: t.category,
      status: t.status,
      messagesCount: t.messages?.length || 0,
      createdAt: t.createdAt,
    })),
  };
};

export const streamPersonalDataPdf = (data, res) => {
  const doc = new PDFDocument({ margin: 50, size: 'A4' });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="nexats-personal-data.pdf"');
  doc.pipe(res);

  doc.fontSize(20).fillColor('#4f46e5').text(`${BRAND_NAME} — Personal Data Export`);
  doc
    .fontSize(9)
    .fillColor('#64748b')
    .text(`Exported at: ${new Date(data.exportedAt).toUTCString()}`);
  doc.moveDown();

  const p = data.profile;
  doc.fontSize(13).fillColor('#0f172a').text('Profile Information');
  doc.fontSize(10).fillColor('#334155');
  doc.text(`Name: ${p.name}`);
  doc.text(`Email: ${p.email}`);
  doc.text(`Phone: ${p.phone || 'Not set'}`);
  doc.text(`Role: ${p.role}`);
  doc.text(`College: ${p.academic.college || '—'} | University: ${p.academic.university || '—'}`);
  doc.text(`Degree / Branch: ${p.academic.degree || '—'} / ${p.academic.branch || '—'}`);
  doc.text(
    `Year: ${p.academic.currentYear || '—'} | Graduation: ${p.academic.graduationYear || '—'}`,
  );
  doc.text(`Address: ${p.address || '—'}`);
  doc.text(`GitHub: ${p.socials.githubUrl || '—'}`);
  doc.text(`LinkedIn: ${p.socials.linkedinUrl || '—'}`);
  doc.text(`Portfolio: ${p.socials.portfolioUrl || '—'}`);
  doc.moveDown();

  doc.fontSize(13).fillColor('#0f172a').text(`Enrollments (${data.enrollments.length})`);
  doc.fontSize(10).fillColor('#334155');
  if (data.enrollments.length === 0) {
    doc.text('No enrollments.');
  } else {
    data.enrollments.forEach((e) => {
      doc.text(`• ${e.itemTitle} (${e.itemType}) — Rs. ${e.amount} — Payment: ${e.paymentStatus}`);
    });
  }
  doc.moveDown();

  doc.fontSize(13).fillColor('#0f172a').text(`Submissions (${data.submissions.length})`);
  doc.fontSize(10).fillColor('#334155');
  if (data.submissions.length === 0) {
    doc.text('No submissions.');
  } else {
    data.submissions.forEach((s) => {
      doc.text(
        `• Week ${s.weekNumber || '-'} ${s.task} (Attempt #${s.attempt}) — ${s.status}${
          s.marks !== null ? ` — Marks: ${s.marks}` : ''
        }`,
      );
    });
  }
  doc.moveDown();

  doc.fontSize(13).fillColor('#0f172a').text(`Certificates (${data.certificates.length})`);
  doc.fontSize(10).fillColor('#334155');
  if (data.certificates.length === 0) {
    doc.text('No certificates issued.');
  } else {
    data.certificates.forEach((c) => {
      doc.text(`• ${c.certId} — ${c.programTitle} (${c.domain}) — ${c.status}`);
    });
  }
  doc.moveDown();

  doc.fontSize(13).fillColor('#0f172a').text(`Support Tickets (${data.tickets.length})`);
  doc.fontSize(10).fillColor('#334155');
  if (data.tickets.length === 0) {
    doc.text('No support tickets.');
  } else {
    data.tickets.forEach((t) => {
      doc.text(`• ${t.ticketNumber}: ${t.subject} [${t.category}] — ${t.status}`);
    });
  }

  doc.end();
};
