import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware.js';
import { authorizeRoles, requirePermission } from '../../middleware/role.middleware.js';
import { validateObjectIdParam } from '../../middleware/validate.middleware.js';
import {
  approveFinalSubmission,
  createTask,
  getWeeklyTasksForProgram,
  listFinalSubmissions,
  listSubmissionsForReview,
  listTasks,
  requestFinalSubmissionChanges,
  reviewSubmission,
  saveWeeklyTasksForProgram,
} from '../assignments/assignment.service.js';
import { sanitizeUser } from '../auth/auth.service.js';
import Certificate from '../certificates/certificate.model.js';
import { issueCertificate } from '../certificates/certificate.service.js';
import Internship from '../internships/internship.model.js';
import {
  createCategory,
  createInternship,
  deleteCategory,
  listCategories,
  listInternships,
  updateCategory,
  updateInternship,
} from '../internships/internship.service.js';
import Product from '../products/product.model.js';
import Ticket from '../tickets/ticket.model.js';
import {
  addTicketReply,
  listAllTickets,
  updateTicketStatus,
} from '../tickets/ticket.service.js';

const router = Router();

// Accessible ONLY to employee and admin (students receive 403)
// Employees NEVER have access to payments, refunds, revenue, global settings, or employee management.
router.use(authenticate, authorizeRoles('admin', 'employee'));

const hasPerm = (user, perm) =>
  user.role === 'admin' ||
  (Array.isArray(user.permissions) && user.permissions.includes(perm));

router.get('/me', async (req, res, next) => {
  try {
    const counts = {};
    const tasks = [];

    if (hasPerm(req.user, 'manage_internships')) {
      tasks.push(
        Internship.countDocuments().then((n) => {
          counts.internships = n;
        }),
      );
    }
    if (hasPerm(req.user, 'manage_notes')) {
      tasks.push(
        Product.countDocuments().then((n) => {
          counts.notes = n;
        }),
      );
    }
    if (hasPerm(req.user, 'manage_certificates')) {
      tasks.push(
        Certificate.countDocuments({ status: 'valid' }).then((n) => {
          counts.certificates = n;
        }),
      );
    }
    if (hasPerm(req.user, 'manage_tickets')) {
      tasks.push(
        Ticket.countDocuments({ status: { $in: ['open', 'in_progress'] } }).then((n) => {
          counts.openTickets = n;
        }),
      );
    }
    if (hasPerm(req.user, 'manage_leads')) {
      tasks.push(
        Lead.countDocuments().then((n) => {
          counts.leads = n;
        }),
      );
    }

    await Promise.all(tasks);
    return res.status(200).json({ user: sanitizeUser(req.user), counts });
  } catch (error) {
    return next(error);
  }
});

// Categories & Internships (manage_internships)
router.get('/categories', requirePermission('manage_internships'), async (_req, res, next) => {
  try {
    const categories = await listCategories({ includeInactive: true });
    return res.status(200).json({ categories });
  } catch (error) {
    return next(error);
  }
});

router.post('/categories', requirePermission('manage_internships'), async (req, res, next) => {
  try {
    const category = await createCategory(req.body || {});
    return res.status(201).json({ category });
  } catch (error) {
    return next(error);
  }
});

router.patch(
  '/categories/:id',
  requirePermission('manage_internships'),
  validateObjectIdParam('id'),
  async (req, res, next) => {
    try {
      const category = await updateCategory(req.params.id, req.body || {});
      return res.status(200).json({ category });
    } catch (error) {
      return next(error);
    }
  },
);

router.delete(
  '/categories/:id',
  requirePermission('manage_internships'),
  validateObjectIdParam('id'),
  async (req, res, next) => {
    try {
      await deleteCategory(req.params.id);
      return res.status(200).json({ status: 'ok' });
    } catch (error) {
      return next(error);
    }
  },
);

router.get('/internships', requirePermission('manage_internships'), async (_req, res, next) => {
  try {
    const internships = await listInternships({ includeInactive: true });
    return res.status(200).json({ internships });
  } catch (error) {
    return next(error);
  }
});

router.post('/internships', requirePermission('manage_internships'), async (req, res, next) => {
  try {
    const internship = await createInternship(req.body || {});
    return res.status(201).json({ internship });
  } catch (error) {
    return next(error);
  }
});

router.patch(
  '/internships/:id',
  requirePermission('manage_internships'),
  validateObjectIdParam('id'),
  async (req, res, next) => {
    try {
      const internship = await updateInternship(req.params.id, req.body || {});
      return res.status(200).json({ internship });
    } catch (error) {
      return next(error);
    }
  },
);

const canEditWeeklyTasks = (req, res, next) => {
  if (hasPerm(req.user, 'manage_internships') || hasPerm(req.user, 'review_tasks')) {
    return next();
  }
  return res.status(403).json({
    message: 'Forbidden: requires manage_internships or review_tasks permission.',
  });
};

router.get(
  '/internships/:programId/weekly-tasks',
  canEditWeeklyTasks,
  validateObjectIdParam('programId'),
  async (req, res, next) => {
    try {
      const data = await getWeeklyTasksForProgram(req.params.programId);
      return res.status(200).json(data);
    } catch (error) {
      return next(error);
    }
  },
);

router.put(
  '/internships/:programId/weekly-tasks',
  canEditWeeklyTasks,
  validateObjectIdParam('programId'),
  async (req, res, next) => {
    try {
      const data = await saveWeeklyTasksForProgram(req.params.programId, req.body?.weeks);
      return res.status(200).json(data);
    } catch (error) {
      return next(error);
    }
  },
);

// Tasks & Reviews (review_tasks)
router.get('/tasks', requirePermission('review_tasks'), async (req, res, next) => {
  try {
    const tasks = await listTasks({ programId: req.query.programId || undefined });
    return res.status(200).json({ tasks });
  } catch (error) {
    return next(error);
  }
});

router.post('/tasks', requirePermission('review_tasks'), async (req, res, next) => {
  try {
    const task = await createTask(req.body || {});
    return res.status(201).json({ task });
  } catch (error) {
    return next(error);
  }
});

router.get('/submissions', requirePermission('review_tasks'), async (req, res, next) => {
  try {
    const submissions = await listSubmissionsForReview({
      status: req.query.status?.trim() || undefined,
      programId: req.query.programId?.trim() || undefined,
    });
    return res.status(200).json({ submissions });
  } catch (error) {
    return next(error);
  }
});

router.patch(
  '/submissions/:id/review',
  requirePermission('review_tasks'),
  validateObjectIdParam('id'),
  async (req, res, next) => {
    try {
      const submission = await reviewSubmission(req.params.id, req.body || {}, req.user);
      return res.status(200).json({ submission });
    } catch (error) {
      return next(error);
    }
  },
);

// Final LinkedIn Submissions & Certificate Unlock (review_tasks)
router.get('/final-submissions', requirePermission('review_tasks'), async (req, res, next) => {
  try {
    const submissions = await listFinalSubmissions({
      status: req.query.status?.trim() || undefined,
      programId: req.query.programId?.trim() || undefined,
      search: req.query.search?.trim() || undefined,
    });
    return res.status(200).json({ submissions });
  } catch (error) {
    return next(error);
  }
});

router.post(
  '/final-submissions/:id/approve',
  requirePermission('review_tasks'),
  validateObjectIdParam('id'),
  async (req, res, next) => {
    try {
      const result = await approveFinalSubmission(req.params.id, req.user);
      return res.status(200).json(result);
    } catch (error) {
      return next(error);
    }
  },
);

router.post(
  '/final-submissions/:id/request-changes',
  requirePermission('review_tasks'),
  validateObjectIdParam('id'),
  async (req, res, next) => {
    try {
      const submission = await requestFinalSubmissionChanges(
        req.params.id,
        req.body?.feedback,
        req.user,
      );
      return res.status(200).json({ submission });
    } catch (error) {
      return next(error);
    }
  },
);

// Notes & Project Kits (manage_notes)
router.get('/notes', requirePermission('manage_notes'), async (_req, res, next) => {
  try {
    const notes = await Product.find().sort({ createdAt: -1 });
    return res.status(200).json({ notes });
  } catch (error) {
    return next(error);
  }
});

router.post('/notes', requirePermission('manage_notes'), async (req, res, next) => {
  try {
    const {
      title,
      category,
      description,
      price,
      isFree = false,
      driveLink = '',
      fileUrl = '',
      isActive = true,
    } = req.body || {};
    if (!title || !category || !description) {
      return res.status(400).json({ message: 'title, category, and description are required.' });
    }
    const resolvedFree = Boolean(isFree);
    const resolvedDriveLink = String(driveLink || fileUrl || '').trim();
    const note = await Product.create({
      title: String(title).trim(),
      category: String(category).trim(),
      description: String(description).trim(),
      isFree: resolvedFree,
      price: resolvedFree ? 0 : Number(price) || 0,
      driveLink: resolvedDriveLink,
      fileUrl: resolvedDriveLink,
      isActive: Boolean(isActive),
    });
    return res.status(201).json({ note });
  } catch (error) {
    return next(error);
  }
});

router.patch(
  '/notes/:id',
  requirePermission('manage_notes'),
  validateObjectIdParam('id'),
  async (req, res, next) => {
    try {
      const allowed = ['title', 'category', 'description', 'isFree', 'price', 'driveLink', 'fileUrl', 'isActive'];
      const update = {};
      for (const key of allowed) {
        if (req.body?.[key] !== undefined) update[key] = req.body[key];
      }
      if (update.driveLink !== undefined || update.fileUrl !== undefined) {
        const resolved = String(update.driveLink || update.fileUrl || '').trim();
        update.driveLink = resolved;
        update.fileUrl = resolved;
      }
      if (update.isFree === true) {
        update.price = 0;
      }
      const note = await Product.findByIdAndUpdate(req.params.id, update, {
        new: true,
        runValidators: true,
      });
      if (!note) return res.status(404).json({ message: 'Resource not found.' });
      return res.status(200).json({ note });
    } catch (error) {
      return next(error);
    }
  },
);

// Certificates (manage_certificates)
router.get('/certificates', requirePermission('manage_certificates'), async (_req, res, next) => {
  try {
    const certificates = await Certificate.find().sort({ createdAt: -1 }).limit(100);
    return res.status(200).json({ certificates });
  } catch (error) {
    return next(error);
  }
});

router.post(
  '/certificates/issue',
  requirePermission('manage_certificates'),
  async (req, res, next) => {
    try {
      const result = await issueCertificate(req.body || {}, req.user);
      return res.status(201).json(result);
    } catch (error) {
      return next(error);
    }
  },
);

// Tickets (manage_tickets)
router.get('/tickets', requirePermission('manage_tickets'), async (req, res, next) => {
  try {
    const tickets = await listAllTickets({
      status: req.query.status?.trim() || undefined,
      category: req.query.category?.trim() || undefined,
    });
    return res.status(200).json({ tickets });
  } catch (error) {
    return next(error);
  }
});

router.post(
  '/tickets/:id/reply',
  requirePermission('manage_tickets'),
  validateObjectIdParam('id'),
  async (req, res, next) => {
    try {
      const ticket = await addTicketReply(req.params.id, req.user, req.body?.body || req.body?.message);
      return res.status(200).json({ ticket });
    } catch (error) {
      return next(error);
    }
  },
);

router.patch(
  '/tickets/:id/status',
  requirePermission('manage_tickets'),
  validateObjectIdParam('id'),
  async (req, res, next) => {
    try {
      const ticket = await updateTicketStatus(req.params.id, req.body?.status);
      return res.status(200).json({ ticket });
    } catch (error) {
      return next(error);
    }
  },
);

export default router;
