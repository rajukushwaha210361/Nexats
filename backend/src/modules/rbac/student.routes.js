import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware.js';
import { authorizeRoles } from '../../middleware/role.middleware.js';
import {
  getSingleStudentInternshipWorkspace,
  getStudentInternshipWorkspace,
  getStudentSubmissions,
  getStudentTasks,
  submitFinalLinkedInProof,
} from '../assignments/assignment.service.js';
import { sanitizeUser } from '../auth/auth.service.js';
import Certificate from '../certificates/certificate.model.js';
import Order from '../commerce/order.model.js';
import Enrollment from '../enrollments/enrollment.model.js';
import Ticket from '../tickets/ticket.model.js';
import Student from '../../models/Student.js';
import { attachRoleToDoc } from '../users/userLookup.js';

const router = Router();

// Strictly STUDENT ONLY and ALWAYS scoped to req.user._id
router.use(authenticate, authorizeRoles('student'));

router.get('/overview', async (req, res, next) => {
  try {
    const [enrollments, paidOrders, tickets] = await Promise.all([
      Enrollment.find({ user: req.user._id }).select('_id itemType').lean(),
      Order.countDocuments({ user: req.user._id, paymentStatus: 'paid' }),
      Ticket.countDocuments({ userId: req.user._id }),
    ]);
    const enrollmentIds = enrollments.map((e) => e._id);
    const certificates = enrollmentIds.length
      ? await Certificate.countDocuments({
          enrollmentId: { $in: enrollmentIds },
          status: 'valid',
        })
      : 0;

    return res.status(200).json({
      overview: {
        internshipsCount: enrollments.filter((e) => e.itemType === 'internship').length,
        notesOrdersCount: paidOrders,
        certificatesCount: certificates,
        ticketsCount: tickets,
      },
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/enrollments', async (req, res, next) => {
  try {
    const enrollments = await Enrollment.find({ user: req.user._id })
      .populate('internship', 'title domain duration fee')
      .populate('product', 'title category price')
      .sort({ createdAt: -1 });
    return res.status(200).json({ enrollments });
  } catch (error) {
    return next(error);
  }
});

router.get('/tasks', async (req, res, next) => {
  try {
    const [tasks, submissions] = await Promise.all([
      getStudentTasks(req.user),
      getStudentSubmissions(req.user),
    ]);
    return res.status(200).json({ tasks, submissions });
  } catch (error) {
    return next(error);
  }
});

router.get('/notes', async (req, res, next) => {
  try {
    const orders = await Order.find({
      user: req.user._id,
      paymentStatus: 'paid',
    })
      .select('orderNumber items totalAmount paidAt createdAt')
      .sort({ createdAt: -1 });
    const notes = orders.flatMap((order) =>
      (order.items || [])
        .filter((item) => item.itemType === 'product' || item.itemType === 'note')
        .map((item) => ({
          orderId: order._id,
          orderNumber: order.orderNumber,
          productId: item.itemId,
          title: item.title,
          price: item.unitPrice,
          purchasedAt: order.paidAt || order.createdAt,
        })),
    );
    return res.status(200).json({ notes });
  } catch (error) {
    return next(error);
  }
});

router.get('/certificates', async (req, res, next) => {
  try {
    const myEnrollments = await Enrollment.find({
      user: req.user._id,
      certificateStatus: 'issued',
    })
      .select('_id')
      .lean();
    const ids = myEnrollments.map((e) => e._id);
    const certificates = ids.length
      ? await Certificate.find({ enrollmentId: { $in: ids }, status: 'valid' }).sort({ issueDate: -1 })
      : [];
    return res.status(200).json({ certificates });
  } catch (error) {
    return next(error);
  }
});

router.get('/internship-workspace', async (req, res, next) => {
  try {
    const data = await getStudentInternshipWorkspace(req.user);
    return res.status(200).json(data);
  } catch (error) {
    return next(error);
  }
});

router.get('/internships/:id', async (req, res, next) => {
  try {
    const data = await getSingleStudentInternshipWorkspace(req.user, req.params.id);
    return res.status(200).json(data);
  } catch (error) {
    return next(error);
  }
});

router.post('/final-submission', async (req, res, next) => {
  try {
    const submission = await submitFinalLinkedInProof(req.body || {}, req.user);
    return res.status(201).json({ submission });
  } catch (error) {
    return next(error);
  }
});

router.put('/final-submission', async (req, res, next) => {
  try {
    const submission = await submitFinalLinkedInProof(req.body || {}, req.user);
    return res.status(200).json({ submission });
  } catch (error) {
    return next(error);
  }
});

router.patch('/final-submission', async (req, res, next) => {
  try {
    const submission = await submitFinalLinkedInProof(req.body || {}, req.user);
    return res.status(200).json({ submission });
  } catch (error) {
    return next(error);
  }
});

router.get('/payments', async (req, res, next) => {
  try {
    const [orders, enrollments] = await Promise.all([
      Order.find({ user: req.user._id })
        .select('orderNumber items totalAmount paymentStatus gatewayPaymentId refundStatus createdAt')
        .sort({ createdAt: -1 }),
      Enrollment.find({ user: req.user._id, amount: { $gt: 0 } })
        .select('itemTitle itemType amount paymentMethod utrNumber paymentStatus verifiedAt createdAt')
        .sort({ createdAt: -1 }),
    ]);
    return res.status(200).json({ orders, enrollments });
  } catch (error) {
    return next(error);
  }
});

router.get('/tickets', async (req, res, next) => {
  try {
    const tickets = await Ticket.find({ userId: req.user._id }).sort({ updatedAt: -1 });
    return res.status(200).json({ tickets });
  } catch (error) {
    return next(error);
  }
});

router.get('/profile', (req, res) => {
  return res.status(200).json({ user: sanitizeUser(req.user) });
});

router.patch('/profile', async (req, res, next) => {
  try {
    // Strictly allow only safe student-editable fields — never role/permissions/isActive/createdBy
    const allowedTop = ['name', 'phone', 'profilePicture', 'address', 'academic', 'socials'];
    const update = {};
    for (const key of allowedTop) {
      if (req.body?.[key] !== undefined) {
        update[key] = req.body[key];
      }
    }
    const updated = await Student.findByIdAndUpdate(req.user._id, update, {
      new: true,
      runValidators: true,
    });
    return res.status(200).json({ user: sanitizeUser(attachRoleToDoc(updated, 'student')) });
  } catch (error) {
    return next(error);
  }
});

export default router;
