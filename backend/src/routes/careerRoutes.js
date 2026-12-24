import { Router } from 'express';
import mongoose from 'mongoose';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorizeRoles, requirePermission } from '../middleware/role.middleware.js';
import { checkHoneypot, validateObjectIdParam } from '../middleware/validate.middleware.js';
import Job from '../models/Job.js';
import JobApplication from '../models/JobApplication.js';
import { logAudit } from '../services/audit.service.js';

const router = Router();

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const toSlug = (text) =>
  String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const safeRegex = (q) => new RegExp(String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

const isValidExternalUrl = (value) => {
  const str = String(value || '').trim();
  if (!str) return false;
  if (/^data:/i.test(str)) return false;
  try {
    const url = new URL(str);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
};

const normalizeRequirements = (raw) => {
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item || '').trim()).filter(Boolean);
  }
  if (typeof raw === 'string') {
    return raw
      .split(/\r?\n/)
      .map((line) => line.replace(/^[-*•]\s*/, '').trim())
      .filter(Boolean);
  }
  return [];
};

const generateUniqueSlug = async (title, excludeId = null) => {
  const base = toSlug(title) || `job-${Date.now()}`;
  let candidate = base;
  let counter = 1;
  while (true) {
    const query = { slug: candidate };
    if (excludeId) query._id = { $ne: excludeId };
    const existing = await Job.findOne(query).select('_id').lean();
    if (!existing) return candidate;
    counter += 1;
    candidate = `${base}-${counter}`;
  }
};

// ---------------- PUBLIC / STUDENT ROUTES ----------------

// GET /api/careers/jobs
router.get('/jobs', async (req, res, next) => {
  try {
    const filter = { isActive: true };
    const search = String(req.query.search || '').trim();
    const department = String(req.query.department || '').trim();
    const jobType = String(req.query.jobType || '').trim();
    const location = String(req.query.location || '').trim();

    if (department && department !== 'All') {
      filter.department = new RegExp(`^${department.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
    }
    if (jobType && jobType !== 'All') {
      if (jobType.toLowerCase() === 'remote') {
        filter.location = /remote/i;
      } else {
        filter.jobType = new RegExp(`^${jobType.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
      }
    }
    if (location && location !== 'All') {
      filter.location = safeRegex(location);
    }
    if (search) {
      const rx = safeRegex(search);
      filter.$or = [
        { title: rx },
        { department: rx },
        { location: rx },
        { description: rx },
        { requirements: rx },
      ];
    }

    const jobs = await Job.find(filter).sort({ createdAt: -1 }).lean();
    res.json({ jobs });
  } catch (error) {
    next(error);
  }
});

// GET /api/careers/jobs/:idOrSlug
router.get('/jobs/:idOrSlug', async (req, res, next) => {
  try {
    const { idOrSlug } = req.params;
    const query = mongoose.isValidObjectId(idOrSlug)
      ? { _id: idOrSlug, isActive: true }
      : { slug: String(idOrSlug || '').toLowerCase().trim(), isActive: true };

    const job = await Job.findOne(query).lean();
    if (!job) {
      return next(createHttpError(404, 'Job opening not found or no longer active.'));
    }
    return res.json({ job });
  } catch (error) {
    return next(error);
  }
});

// POST /api/careers/jobs/:jobId/apply (login required, students only)
router.post(
  '/jobs/:jobId/apply',
  authenticate,
  checkHoneypot,
  validateObjectIdParam('jobId'),
  async (req, res, next) => {
    try {
      if (req.user.role !== 'student') {
        return next(
          createHttpError(403, 'Admin and employee accounts cannot apply for jobs.'),
        );
      }

      const { jobId } = req.params;
      const job = await Job.findById(jobId).lean();
      if (!job || !job.isActive) {
        return next(createHttpError(404, 'Job opening not found or closed.'));
      }
      if (job.deadline && new Date(job.deadline).getTime() < Date.now()) {
        return next(createHttpError(400, 'The application deadline for this role has passed.'));
      }

      const fullName = String(req.body?.fullName || req.body?.name || req.user.name || '').trim();
      const applicantEmail = String(
        req.body?.applicantEmail || req.body?.email || req.user.email || '',
      )
        .trim()
        .toLowerCase();
      const phone = String(req.body?.phone || '').trim();
      const resumeUrl = String(req.body?.resumeUrl || '').trim();
      const resumePublicId = String(req.body?.resumePublicId || '').trim();
      const portfolioUrl = String(req.body?.portfolioUrl || '').trim();
      const linkedinUrl = String(req.body?.linkedinUrl || '').trim();
      const coverNote = String(req.body?.coverNote || '').trim();

      if (!fullName || !applicantEmail || !resumeUrl) {
        return next(
          createHttpError(400, 'Full name, email, and resume URL are required.'),
        );
      }
      if (!/^\S+@\S+\.\S+$/.test(applicantEmail)) {
        return next(createHttpError(400, 'Please enter a valid email address.'));
      }
      if (!isValidExternalUrl(resumeUrl)) {
        return next(
          createHttpError(
            400,
            'Please provide a valid http/https external URL for your resume (Google Drive, Cloudinary, etc.). Base64 files are not allowed.',
          ),
        );
      }
      if (portfolioUrl && !isValidExternalUrl(portfolioUrl)) {
        return next(createHttpError(400, 'Portfolio URL must be a valid http/https link.'));
      }
      if (linkedinUrl && !isValidExternalUrl(linkedinUrl)) {
        return next(createHttpError(400, 'LinkedIn URL must be a valid http/https link.'));
      }

      const existing = await JobApplication.findOne({
        jobId,
        userId: req.user._id,
      })
        .select('_id')
        .lean();
      if (existing) {
        return next(createHttpError(409, 'You have already applied for this role.'));
      }

      const application = await JobApplication.create({
        jobId,
        userId: req.user._id,
        fullName,
        applicantEmail,
        phone,
        resumeUrl,
        resumePublicId,
        portfolioUrl,
        linkedinUrl,
        coverNote,
        status: 'applied',
      });

      return res.status(201).json({
        message: 'Application submitted successfully.',
        application,
      });
    } catch (error) {
      if (error?.code === 11000) {
        return next(createHttpError(409, 'You have already applied for this role.'));
      }
      return next(error);
    }
  },
);

// GET /api/careers/my-applications (authenticated student)
router.get(
  '/my-applications',
  authenticate,
  authorizeRoles('student'),
  async (req, res, next) => {
    try {
      const applications = await JobApplication.find({ userId: req.user._id })
        .select('-reviewerNotes')
        .populate('jobId', 'title slug department location jobType experience salaryRange isActive')
        .sort({ createdAt: -1 })
        .lean();

      res.json({ applications });
    } catch (error) {
      next(error);
    }
  },
);

// GET /api/careers/applications/:appId (only applicant or admin/employee with manage_careers)
router.get(
  '/applications/:appId',
  authenticate,
  validateObjectIdParam('appId'),
  async (req, res, next) => {
    try {
      const application = await JobApplication.findById(req.params.appId)
        .populate('jobId', 'title slug department location jobType experience salaryRange isActive')
        .lean();

      if (!application) {
        return next(createHttpError(404, 'Application not found.'));
      }

      const isOwner = String(application.userId) === String(req.user._id);
      const isStaffWithPerm =
        req.user.role === 'admin' ||
        (req.user.role === 'employee' &&
          Array.isArray(req.user.permissions) &&
          req.user.permissions.includes('manage_careers'));

      if (!isOwner && !isStaffWithPerm) {
        return next(createHttpError(403, 'You do not have access to view this application.'));
      }

      if (!isStaffWithPerm) {
        delete application.reviewerNotes;
      }

      return res.json({ application });
    } catch (error) {
      return next(error);
    }
  },
);

// ---------------- ADMIN & EMPLOYEE (manage_careers) ROUTES ----------------
router.use('/admin', authenticate, requirePermission('manage_careers'));

// GET /api/careers/admin/jobs
router.get('/admin/jobs', async (_req, res, next) => {
  try {
    const [jobs, counts] = await Promise.all([
      Job.find().sort({ createdAt: -1 }).lean(),
      JobApplication.aggregate([
        { $group: { _id: '$jobId', count: { $sum: 1 } } },
      ]),
    ]);

    const countMap = new Map(counts.map((c) => [String(c._id), c.count]));
    const enriched = jobs.map((job) => ({
      ...job,
      applicantCount: countMap.get(String(job._id)) || 0,
    }));

    res.json({ jobs: enriched });
  } catch (error) {
    next(error);
  }
});

// POST /api/careers/admin/jobs
router.post('/admin/jobs', async (req, res, next) => {
  try {
    const title = String(req.body?.title || '').trim();
    const description = String(req.body?.description || '').trim();
    if (!title || !description) {
      return next(createHttpError(400, 'Job title and description are required.'));
    }

    const slug = await generateUniqueSlug(req.body?.slug || title);
    const job = await Job.create({
      title,
      slug,
      department: String(req.body?.department || 'Engineering').trim(),
      location: String(req.body?.location || 'Remote').trim(),
      jobType: req.body?.jobType || 'Full-Time',
      experience: String(req.body?.experience || 'Fresher').trim(),
      salaryRange: String(req.body?.salaryRange || '').trim(),
      deadline: req.body?.deadline ? new Date(req.body.deadline) : null,
      description,
      requirements: normalizeRequirements(req.body?.requirements),
      isActive: req.body?.isActive !== undefined ? Boolean(req.body.isActive) : true,
      createdBy: req.user._id,
    });

    await logAudit({
      actor: req.user,
      action: 'career.job.create',
      targetType: 'Job',
      targetId: String(job._id),
      details: { title: job.title, department: job.department },
      req,
    });

    return res.status(201).json({ job });
  } catch (error) {
    return next(error);
  }
});

// PUT /api/careers/admin/jobs/:id
router.put('/admin/jobs/:id', validateObjectIdParam('id'), async (req, res, next) => {
  try {
    const existing = await Job.findById(req.params.id);
    if (!existing) {
      return next(createHttpError(404, 'Job not found.'));
    }

    const update = {};
    if (req.body?.title !== undefined) {
      const title = String(req.body.title).trim();
      if (!title) return next(createHttpError(400, 'Job title cannot be empty.'));
      update.title = title;
    }
    if (req.body?.slug !== undefined) {
      update.slug = await generateUniqueSlug(req.body.slug, existing._id);
    }
    if (req.body?.department !== undefined) update.department = String(req.body.department).trim();
    if (req.body?.location !== undefined) update.location = String(req.body.location).trim();
    if (req.body?.jobType !== undefined) update.jobType = req.body.jobType;
    if (req.body?.experience !== undefined) update.experience = String(req.body.experience).trim();
    if (req.body?.salaryRange !== undefined) update.salaryRange = String(req.body.salaryRange).trim();
    if (req.body?.deadline !== undefined) {
      update.deadline = req.body.deadline ? new Date(req.body.deadline) : null;
    }
    if (req.body?.description !== undefined) {
      const description = String(req.body.description).trim();
      if (!description) return next(createHttpError(400, 'Description cannot be empty.'));
      update.description = description;
    }
    if (req.body?.requirements !== undefined) {
      update.requirements = normalizeRequirements(req.body.requirements);
    }
    if (req.body?.isActive !== undefined) {
      update.isActive = Boolean(req.body.isActive);
    }

    const job = await Job.findByIdAndUpdate(req.params.id, update, {
      new: true,
      runValidators: true,
    });

    await logAudit({
      actor: req.user,
      action: 'career.job.update',
      targetType: 'Job',
      targetId: String(job._id),
      details: { title: job.title, isActive: job.isActive },
      req,
    });

    return res.json({ job });
  } catch (error) {
    return next(error);
  }
});

// DELETE /api/careers/admin/jobs/:id
router.delete('/admin/jobs/:id', validateObjectIdParam('id'), async (req, res, next) => {
  try {
    const job = await Job.findByIdAndDelete(req.params.id);
    if (!job) {
      return next(createHttpError(404, 'Job not found.'));
    }

    const deletedApps = await JobApplication.deleteMany({ jobId: job._id });

    await logAudit({
      actor: req.user,
      action: 'career.job.delete',
      targetType: 'Job',
      targetId: String(job._id),
      details: { title: job.title, deletedApplications: deletedApps.deletedCount || 0 },
      req,
    });

    return res.json({
      status: 'ok',
      deletedJobId: job._id,
      deletedApplications: deletedApps.deletedCount || 0,
    });
  } catch (error) {
    return next(error);
  }
});

// GET /api/careers/admin/jobs/:id/applications
router.get('/admin/jobs/:id/applications', validateObjectIdParam('id'), async (req, res, next) => {
  try {
    const job = await Job.findById(req.params.id).lean();
    if (!job) {
      return next(createHttpError(404, 'Job not found.'));
    }

    const applications = await JobApplication.find({ jobId: job._id })
      .sort({ createdAt: -1 })
      .lean();

    return res.json({ job, applications });
  } catch (error) {
    return next(error);
  }
});

// PATCH /api/careers/admin/applications/:appId/status
router.patch(
  '/admin/applications/:appId/status',
  validateObjectIdParam('appId'),
  async (req, res, next) => {
    try {
      const allowedStatuses = ['applied', 'shortlisted', 'interview', 'rejected', 'hired'];
      const status = String(req.body?.status || '').trim();
      if (!allowedStatuses.includes(status)) {
        return next(
          createHttpError(400, `Status must be one of: ${allowedStatuses.join(', ')}.`),
        );
      }

      const update = { status };
      if (req.body?.reviewerNotes !== undefined) {
        update.reviewerNotes = String(req.body.reviewerNotes).trim();
      }
      if (req.body?.candidateMessage !== undefined) {
        update.candidateMessage = String(req.body.candidateMessage).trim();
      }

      const application = await JobApplication.findByIdAndUpdate(req.params.appId, update, {
        new: true,
        runValidators: true,
      });
      if (!application) {
        return next(createHttpError(404, 'Application not found.'));
      }

      await logAudit({
        actor: req.user,
        action: 'career.application.status',
        targetType: 'JobApplication',
        targetId: String(application._id),
        details: { status: application.status, jobId: String(application.jobId) },
        req,
      });

      return res.json({ application });
    } catch (error) {
      return next(error);
    }
  },
);

export default router;
