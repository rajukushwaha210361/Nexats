import ExcelJS from 'exceljs';
import mongoose from 'mongoose';
import { env } from '../../config/env.js';
import Admin from '../../models/Admin.js';
import AuditLog from '../../models/AuditLog.js';
import Employee from '../../models/Employee.js';
import Job from '../../models/Job.js';
import JobApplication from '../../models/JobApplication.js';
import Settings from '../../models/Settings.js';
import Student from '../../models/Student.js';
import {
  isEmailConfigured,
  sendOfferLetterEmail,
  sendPaymentVerified,
} from '../../services/email.service.js';
import { computeOfferDates, generateOfferLetterPdf } from '../../../utils/generateOfferLetter.js';
import Submission from '../assignments/submission.model.js';
import Task from '../assignments/task.model.js';
import RecoveryOtp from '../auth/recoveryOtp.model.js';
import Certificate from '../certificates/certificate.model.js';
import { issueCertificate } from '../certificates/certificate.service.js';
import Invoice from '../commerce/invoice.model.js';
import Order from '../commerce/order.model.js';
import Enrollment from '../enrollments/enrollment.model.js';
import Internship from '../internships/internship.model.js';
import Product from '../products/product.model.js';
import Ticket from '../tickets/ticket.model.js';
import {
  attachRoleToDoc,
  ensureEmailUniqueAcrossRoles,
  findAccountByIdAndRole,
} from '../users/userLookup.js';

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const findCertificateByIdOrCode = async (idOrCertId) => {
  if (mongoose.Types.ObjectId.isValid(idOrCertId)) {
    const byId = await Certificate.findById(idOrCertId);
    if (byId) return byId;
  }
  const normalized = String(idOrCertId || '').trim().toUpperCase();
  if (!normalized) return null;
  return Certificate.findOne({ certId: normalized });
};

export const getAdminStats = async () => {
  const [
    totalStudents,
    totalEnrollments,
    pendingPayments,
    pendingWithUtr,
    verifiedRevenueAgg,
    issuedCertificates,
    revokedCertificates,
    activeInternships,
    activeProducts,
  ] = await Promise.all([
    Student.countDocuments(),
    Enrollment.countDocuments(),
    Enrollment.countDocuments({ paymentStatus: 'pending', amount: { $gt: 0 } }),
    Enrollment.countDocuments({
      paymentStatus: 'pending',
      utrNumber: { $exists: true, $ne: null },
    }),
    Enrollment.aggregate([
      { $match: { paymentStatus: 'verified' } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    Certificate.countDocuments({ status: 'valid' }),
    Certificate.countDocuments({ status: 'revoked' }),
    Internship.countDocuments({ isActive: true }),
    Product.countDocuments({ isActive: true }),
  ]);

  return {
    totalStudents,
    totalEnrollments,
    pendingPayments,
    pendingWithUtr,
    verifiedRevenue: verifiedRevenueAgg[0]?.total || 0,
    issuedCertificates,
    revokedCertificates,
    activeInternships,
    activeProducts,
  };
};

export const listAdminEnrollments = async ({
  status,
  paymentStatus,
  itemType,
  hasUtr,
  search,
} = {}) => {
  const filter = {};
  if (status) filter.status = status;
  if (paymentStatus) filter.paymentStatus = paymentStatus;
  if (itemType) filter.itemType = itemType;
  if (hasUtr === 'true') {
    filter.utrNumber = { $exists: true, $ne: null };
  }
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [
      { fullName: regex },
      { email: regex },
      { phone: regex },
      { itemTitle: regex },
      { utrNumber: regex },
    ];
  }

  return Enrollment.find(filter)
    .populate('internship', 'title domain fee duration')
    .populate('product', 'title category price')
    .populate('verifiedBy', 'name email')
    .sort({ createdAt: -1 });
};

export const reviewEnrollmentPayment = async (enrollmentId, payload, adminUser) => {
  const rawDecision = String(payload?.action || payload?.paymentStatus || '')
    .trim()
    .toLowerCase();

  let nextPaymentStatus;
  if (rawDecision === 'verify' || rawDecision === 'verified') {
    nextPaymentStatus = 'verified';
  } else if (rawDecision === 'reject' || rawDecision === 'rejected') {
    nextPaymentStatus = 'rejected';
  } else {
    throw createHttpError(
      400,
      'Provide action "verify" or "reject" (or paymentStatus "verified" | "rejected").',
    );
  }

  let enrollment = await Enrollment.findById(enrollmentId);
  if (!enrollment) {
    throw createHttpError(404, 'Enrollment not found.');
  }

  if (typeof enrollment.populate === 'function') {
    await enrollment.populate([
      { path: 'internship', select: 'title domain duration durationWeeks' },
      { path: 'user', select: 'name email' },
    ]);
  }

  enrollment.paymentStatus = nextPaymentStatus;
  enrollment.verifiedBy = adminUser._id;
  enrollment.verifiedAt = new Date();
  let offerPdfBuffer = null;
  let shouldSendOfferEmail = false;

  if (nextPaymentStatus === 'verified') {
    if (enrollment.status === 'pending') {
      enrollment.status = enrollment.itemType === 'internship' ? 'enrolled' : 'confirmed';
    }
    if (!enrollment.certificateStatus) {
      enrollment.certificateStatus = 'locked';
    }
    if (enrollment.itemType === 'product') {
      enrollment.serviceDelivered = true;
      enrollment.deliveryStatus = 'delivered';
      enrollment.deliveredAt = new Date();
    } else if (enrollment.itemType === 'internship') {
      if (!enrollment.offerRefId) {
        const year = new Date().getFullYear();
        let seq = 1;
        try {
          const existingCount = await Enrollment.countDocuments({
            offerRefId: new RegExp(`^NX/OFR/${year}/`),
          });
          seq = existingCount + 1;
        } catch {
          seq = Math.floor(1000 + Math.random() * 9000);
        }
        enrollment.offerRefId = `NX/OFR/${year}/${String(seq).padStart(4, '0')}`;
      }
      const verificationDate = enrollment.verifiedAt || new Date();
      if (!enrollment.offerLetterIssuedAt) {
        enrollment.offerLetterIssuedAt = verificationDate;
      }
      if (!enrollment.offerIssueDate) {
        enrollment.offerIssueDate = verificationDate;
      }
      const dates = computeOfferDates({
        verifiedAt: verificationDate,
        issuedAt: enrollment.offerLetterIssuedAt,
        issueDate: enrollment.offerIssueDate,
        startDate: enrollment.offerStartDate,
        endDate: enrollment.offerEndDate,
        durationWeeks: enrollment.internship?.durationWeeks,
        durationText: enrollment.internship?.duration,
      });
      if (!enrollment.offerStartDate) {
        enrollment.offerStartDate = dates.startDateObj;
      }
      if (!enrollment.offerEndDate) {
        enrollment.offerEndDate = dates.endDateObj;
      }
      if (!enrollment.offerLetterSentAt) {
        const studentName = enrollment.certificateName || enrollment.fullName || enrollment.user?.name;
        const internshipTitle = enrollment.internship?.title || enrollment.itemTitle;
        offerPdfBuffer = await generateOfferLetterPdf({
          studentName,
          internshipTitle,
          offerRefId: enrollment.offerRefId,
          issueDate: dates.issueDate,
          startDate: dates.startDate,
          endDate: dates.endDate,
          duration: dates.duration,
        });
        enrollment.offerLetterSentAt = new Date();
        shouldSendOfferEmail = true;
      }
    }
  } else if (nextPaymentStatus === 'rejected' && enrollment.itemType === 'product') {
    enrollment.serviceDelivered = false;
    enrollment.deliveryStatus = 'undelivered';
    enrollment.deliveredAt = null;
  }

  await enrollment.save();
  await enrollment.populate('verifiedBy', 'name email');

  if (nextPaymentStatus === 'verified') {
    sendPaymentVerified({
      to: enrollment.email,
      fullName: enrollment.fullName,
      itemTitle: enrollment.itemTitle,
      amount: enrollment.amount,
      utrNumber: enrollment.utrNumber,
      enrollmentId: enrollment._id.toString(),
    }).catch(() => {});

    if (shouldSendOfferEmail && offerPdfBuffer) {
      sendOfferLetterEmail({
        to: enrollment.email,
        studentName: enrollment.certificateName || enrollment.fullName || enrollment.user?.name,
        internshipTitle: enrollment.internship?.title || enrollment.itemTitle,
        offerRefId: enrollment.offerRefId,
        pdfBuffer: offerPdfBuffer,
      }).catch(() => {});
    }
  }

  return enrollment;
};

export const listAdminCertificates = async ({ status, search } = {}) => {
  const filter = {};
  if (status) filter.status = status;
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [
      { certId: regex },
      { studentName: regex },
      { domain: regex },
      { programTitle: regex },
    ];
  }

  return Certificate.find(filter).sort({ createdAt: -1 });
};

export const revokeCertificate = async (idOrCertId) => {
  const certificate = await findCertificateByIdOrCode(idOrCertId);
  if (!certificate) {
    throw createHttpError(404, 'Certificate not found.');
  }

  if (certificate.status === 'revoked') {
    throw createHttpError(400, 'Certificate is already revoked.');
  }

  certificate.status = 'revoked';
  await certificate.save();

  if (certificate.enrollmentId) {
    await Enrollment.findByIdAndUpdate(certificate.enrollmentId, {
      certificateStatus: 'locked',
      serviceDelivered: false,
      deliveryStatus: 'undelivered',
      deliveredAt: null,
    });
  }

  return certificate;
};

export const reissueCertificate = async (idOrCertId, overrides = {}, adminUser = null) => {
  const previousCertificate = await findCertificateByIdOrCode(idOrCertId);
  if (!previousCertificate) {
    throw createHttpError(404, 'Certificate not found.');
  }

  if (previousCertificate.status !== 'revoked') {
    previousCertificate.status = 'revoked';
    await previousCertificate.save();
  }

  // Create a fresh certificate ID & QR code without triggering duplicate enrollmentId conflict
  const payload = {
    studentName: overrides.studentName || previousCertificate.studentName,
    domain: overrides.domain || previousCertificate.domain,
    programTitle: overrides.programTitle || previousCertificate.programTitle,
    githubUrl:
      overrides.githubUrl !== undefined ? overrides.githubUrl : previousCertificate.githubUrl,
    issueDate: overrides.issueDate || new Date().toISOString(),
  };

  if (previousCertificate.enrollmentId) {
    payload.enrollmentId = previousCertificate.enrollmentId;
    payload.forceOverride = true;
  }

  const { certificate, verifyUrl } = await issueCertificate(payload, adminUser);
  return {
    previousCertificate,
    certificate,
    verifyUrl,
  };
};

export const restoreCertificate = async (idOrCertId) => {
  const certificate = await findCertificateByIdOrCode(idOrCertId);
  if (!certificate) {
    throw createHttpError(404, 'Certificate not found.');
  }
  if (certificate.status === 'valid') {
    throw createHttpError(400, 'Certificate is already valid.');
  }

  certificate.status = 'valid';
  await certificate.save();

  if (certificate.enrollmentId) {
    await Enrollment.findByIdAndUpdate(certificate.enrollmentId, {
      certificateStatus: 'issued',
      status: 'completed',
      serviceDelivered: true,
      deliveryStatus: 'delivered',
      deliveredAt: new Date(),
    });
  }

  return certificate;
};

export const deleteRevokedCertificate = async (idOrCertId) => {
  const certificate = await findCertificateByIdOrCode(idOrCertId);
  if (!certificate) {
    throw createHttpError(404, 'Certificate not found.');
  }
  if (certificate.status !== 'revoked') {
    throw createHttpError(
      400,
      'Only revoked certificates can be deleted. Revoke the certificate first.',
    );
  }

  const enrollmentId = certificate.enrollmentId;
  const certId = certificate.certId;
  await Certificate.findByIdAndDelete(certificate._id);

  if (enrollmentId) {
    const anotherValid = await Certificate.findOne({ enrollmentId, status: 'valid' }).lean();
    if (!anotherValid) {
      await Enrollment.findByIdAndUpdate(enrollmentId, {
        certificateStatus: 'locked',
        serviceDelivered: false,
        deliveryStatus: 'undelivered',
        deliveredAt: null,
      });
    }
  }

  return { deletedCertId: certId };
};

// ---------------- EMPLOYEE MANAGEMENT (ADMIN ONLY) ----------------
const ALLOWED_EMPLOYEE_PERMS = [
  'manage_internships',
  'review_tasks',
  'manage_notes',
  'manage_certificates',
  'manage_tickets',
  'manage_leads',
  'manage_careers',
];

const sanitizeEmployeePermissions = (permissions) => {
  if (!Array.isArray(permissions)) return [];
  return [...new Set(permissions.filter((p) => ALLOWED_EMPLOYEE_PERMS.includes(p)))];
};

const formatEmployee = (user, forcedRole = null) => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
  phone: user.phone || '',
  role: forcedRole || user.role,
  permissions: Array.isArray(user.permissions) ? user.permissions : [],
  isActive: user.isActive !== false,
  createdBy: user.createdBy
    ? typeof user.createdBy === 'object' && user.createdBy.name
      ? { id: user.createdBy._id.toString(), name: user.createdBy.name, email: user.createdBy.email }
      : user.createdBy.toString()
    : null,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

export const listEmployees = async ({ search, isActive } = {}) => {
  const filter = {};
  if (isActive === 'true') filter.isActive = true;
  if (isActive === 'false') filter.isActive = false;
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: regex }, { email: regex }, { phone: regex }];
  }

  const employees = await Employee.find(filter)
    .populate('createdBy', 'name email')
    .sort({ createdAt: -1 });
  return employees.map((e) => formatEmployee(e, 'employee'));
};

export const createEmployee = async (payload, adminUser) => {
  const { name, email, password, phone = '', permissions = [], isActive = true } = payload;
  if (!name || !email || !password) {
    throw createHttpError(400, 'Name, email, and password are required.');
  }
  if (String(password).length < 6) {
    throw createHttpError(400, 'Password must be at least 6 characters.');
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  await ensureEmailUniqueAcrossRoles(normalizedEmail);

  const employee = await Employee.create({
    name: String(name).trim(),
    email: normalizedEmail,
    phone: String(phone || '').trim(),
    password: String(password),
    permissions: sanitizeEmployeePermissions(permissions),
    isActive: Boolean(isActive),
    createdBy: adminUser?._id || null,
  });

  return formatEmployee(employee, 'employee');
};

export const updateEmployee = async (id, payload) => {
  const employee = await Employee.findById(id);
  if (!employee) {
    throw createHttpError(404, 'Employee not found.');
  }

  if (payload.name !== undefined && String(payload.name).trim()) {
    employee.name = String(payload.name).trim();
  }
  if (payload.phone !== undefined) {
    employee.phone = String(payload.phone || '').trim();
  }
  if (payload.permissions !== undefined) {
    employee.permissions = sanitizeEmployeePermissions(payload.permissions);
  }
  if (payload.isActive !== undefined) {
    employee.isActive = Boolean(payload.isActive);
  }
  if (payload.password !== undefined && String(payload.password).length > 0) {
    if (String(payload.password).length < 6) {
      throw createHttpError(400, 'Password must be at least 6 characters.');
    }
    employee.password = String(payload.password);
  }

  await employee.save();
  await employee.populate('createdBy', 'name email');
  return formatEmployee(employee, 'employee');
};

export const setEmployeeStatus = async (id, isActive) => {
  const employee = await Employee.findById(id);
  if (!employee) {
    throw createHttpError(404, 'Employee not found.');
  }
  employee.isActive = Boolean(isActive);
  await employee.save();
  return formatEmployee(employee, 'employee');
};

export const deleteEmployee = async (id, actor = null) => {
  if (actor && id === actor._id.toString()) {
    throw createHttpError(400, 'You cannot delete your own account.');
  }
  const employee = await Employee.findByIdAndDelete(id);
  if (!employee) {
    throw createHttpError(404, 'Employee not found.');
  }
  await RecoveryOtp.deleteMany({ userId: employee._id });
  return { deletedId: employee._id.toString(), email: employee.email };
};

// ---------------- UNIFIED USER MANAGEMENT (STUDENTS, EMPLOYEES, OTHER ADMINS) ----------------
export const listAllUsers = async ({ role, search, isActive } = {}) => {
  const filter = {};
  if (isActive === 'true') filter.isActive = true;
  if (isActive === 'false') filter.isActive = false;
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: regex }, { email: regex }, { phone: regex }];
  }

  const queries = [];
  if (!role || role === 'admin') {
    queries.push(
      Admin.find(filter)
        .sort({ createdAt: -1 })
        .then((docs) => docs.map((d) => formatEmployee(d, 'admin'))),
    );
  }
  if (!role || role === 'employee') {
    queries.push(
      Employee.find(filter)
        .populate('createdBy', 'name email')
        .sort({ createdAt: -1 })
        .then((docs) => docs.map((d) => formatEmployee(d, 'employee'))),
    );
  }
  if (!role || role === 'student') {
    queries.push(
      Student.find(filter)
        .sort({ createdAt: -1 })
        .then((docs) => docs.map((d) => formatEmployee(d, 'student'))),
    );
  }

  const groups = await Promise.all(queries);
  return groups
    .flat()
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
};

export const setUserStatus = async (id, isActive, actor = null) => {
  if (actor && id === actor._id.toString() && isActive === false) {
    throw createHttpError(400, 'You cannot deactivate your own account.');
  }
  const found = await findAccountByIdAndRole(id);
  if (!found) throw createHttpError(404, 'User not found.');
  if (found.role === 'admin') {
    throw createHttpError(403, 'Admin role cannot be changed');
  }
  found.doc.isActive = Boolean(isActive);
  await found.doc.save();
  return formatEmployee(attachRoleToDoc(found.doc, found.role), found.role);
};

export const deleteUserAccount = async (id, actor = null) => {
  if (actor && id === actor._id.toString()) {
    throw createHttpError(400, 'You cannot delete your own account.');
  }

  const found = await findAccountByIdAndRole(id);
  if (!found) {
    throw createHttpError(404, 'User not found.');
  }

  const { doc: target, role, Model } = found;
  if (role === 'admin') {
    throw createHttpError(403, 'Admin role cannot be changed');
  }

  await Model.findByIdAndDelete(target._id);
  await RecoveryOtp.deleteMany({ userId: target._id });
  return {
    deletedId: target._id.toString(),
    email: target.email,
    role,
  };
};

// ---------------- SYSTEM AUDIT LOGS, SETTINGS, HEALTH & BACKUPS ----------------
export const listAuditLogs = async ({ action, targetEntity, search, limit = 100 } = {}) => {
  const filter = {};
  if (action) filter.action = action;
  if (targetEntity) filter.targetEntity = targetEntity;
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [
      { actorName: regex },
      { actorEmail: regex },
      { action: regex },
      { targetId: regex },
      { ip: regex },
    ];
  }
  const safeLimit = Math.min(Math.max(Number.parseInt(limit, 10) || 100, 1), 500);
  return AuditLog.find(filter).sort({ createdAt: -1 }).limit(safeLimit).lean();
};

export const getOrCreateSettings = async () => {
  let settings = await Settings.findOne({ key: 'global' });
  if (!settings) {
    settings = await Settings.create({ key: 'global' });
  }
  return settings;
};

export const updateSettings = async (payload, actor) => {
  const settings = await getOrCreateSettings();

  for (const field of ['companyName', 'logoUrl', 'faviconUrl', 'maintenanceMessage']) {
    if (payload[field] !== undefined) settings[field] = String(payload[field]).trim();
  }
  if (typeof payload.maintenanceMode === 'boolean') {
    settings.maintenanceMode = payload.maintenanceMode;
  }

  for (const nested of ['contact', 'socialLinks', 'seoDefaults', 'integrations', 'modules']) {
    if (payload[nested] && typeof payload[nested] === 'object') {
      settings[nested] = {
        ...(settings[nested]?.toObject?.() || settings[nested]),
        ...payload[nested],
      };
    }
  }

  settings.updatedBy = actor?._id || null;
  await settings.save();
  return settings;
};

export const getSystemHealth = async () => {
  const dbStateMap = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };

  const memory = process.memoryUsage();
  const [
    admins,
    employees,
    students,
    internships,
    products,
    enrollments,
    orders,
    invoices,
    certificates,
    tasks,
    submissions,
    tickets,
    jobs,
    jobApplications,
    auditLogs,
  ] = await Promise.all([
    Admin.countDocuments(),
    Employee.countDocuments(),
    Student.countDocuments(),
    Internship.countDocuments(),
    Product.countDocuments(),
    Enrollment.countDocuments(),
    Order.countDocuments(),
    Invoice.countDocuments(),
    Certificate.countDocuments(),
    Task.countDocuments(),
    Submission.countDocuments(),
    Ticket.countDocuments(),
    Job.countDocuments(),
    JobApplication.countDocuments(),
    AuditLog.countDocuments(),
  ]);

  return {
    status: mongoose.connection.readyState === 1 ? 'healthy' : 'degraded',
    timestamp: new Date().toISOString(),
    nodeVersion: process.version,
    environment: env.nodeEnv,
    uptimeSeconds: Math.floor(process.uptime()),
    database: {
      state: dbStateMap[mongoose.connection.readyState] || 'unknown',
      host: mongoose.connection.host || '',
      name: mongoose.connection.name || '',
    },
    memoryMb: {
      rss: Math.round(memory.rss / (1024 * 1024)),
      heapUsed: Math.round(memory.heapUsed / (1024 * 1024)),
      heapTotal: Math.round(memory.heapTotal / (1024 * 1024)),
    },
    integrations: {
      smtpConfigured: isEmailConfigured(),
      razorpayConfigured: Boolean(env.razorpay.keyId && env.razorpay.keySecret),
      webhookConfigured: Boolean(env.razorpay.webhookSecret),
    },
    collections: {
      admins,
      employees,
      students,
      internships,
      products,
      enrollments,
      orders,
      invoices,
      certificates,
      tasks,
      submissions,
      tickets,
      jobs,
      jobApplications,
      auditLogs,
    },
  };
};

export const generateDatabaseBackup = async () => {
  const [
    admins,
    employees,
    students,
    internships,
    products,
    enrollments,
    orders,
    invoices,
    certificates,
    tasks,
    submissions,
    tickets,
    jobs,
    jobApplications,
    settings,
    auditLogs,
  ] = await Promise.all([
    Admin.find().select('-password -pendingEmailChange.otpHash -pendingPhoneChange.otpHash').lean(),
    Employee.find().select('-password -pendingEmailChange.otpHash -pendingPhoneChange.otpHash').lean(),
    Student.find().select('-password -pendingEmailChange.otpHash -pendingPhoneChange.otpHash').lean(),
    Internship.find().lean(),
    Product.find().lean(),
    Enrollment.find().lean(),
    Order.find().lean(),
    Invoice.find().lean(),
    Certificate.find().lean(),
    Task.find().lean(),
    Submission.find().lean(),
    Ticket.find().lean(),
    Job.find().lean(),
    JobApplication.find().lean(),
    Settings.find().lean(),
    AuditLog.find().sort({ createdAt: -1 }).limit(1000).lean(),
  ]);

  return {
    backupVersion: '1.0',
    exportedAt: new Date().toISOString(),
    database: mongoose.connection.name || 'nexats',
    counts: {
      admins: admins.length,
      employees: employees.length,
      students: students.length,
      internships: internships.length,
      products: products.length,
      enrollments: enrollments.length,
      orders: orders.length,
      invoices: invoices.length,
      certificates: certificates.length,
      tasks: tasks.length,
      submissions: submissions.length,
      tickets: tickets.length,
      jobs: jobs.length,
      jobApplications: jobApplications.length,
      settings: settings.length,
      auditLogs: auditLogs.length,
    },
    data: {
      admins,
      employees,
      students,
      internships,
      products,
      enrollments,
      orders,
      invoices,
      certificates,
      tasks,
      submissions,
      tickets,
      jobs,
      jobApplications,
      settings,
      auditLogs,
    },
  };
};

// ---------------- STUDENTS & PAYMENTS REPORT + DELIVERY TRACKING + EXCEL ----------------
const normalizeOrderPaymentStatus = (status) => {
  if (status === 'paid') return 'verified';
  if (status === 'failed' || status === 'refunded') return 'rejected';
  return 'pending';
};

const formatDateShort = (value) => {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toISOString().slice(0, 10);
};

export const getStudentsReport = async ({
  itemType = 'all',
  paymentStatus = 'all',
  deliveryStatus = 'all',
  search = '',
} = {}) => {
  const [students, enrollments, orders] = await Promise.all([
    Student.find().select('name email phone isActive createdAt').sort({ createdAt: -1 }).lean(),
    Enrollment.find({ status: { $ne: 'cancelled' } })
      .sort({ createdAt: -1 })
      .lean(),
    Order.find({ 'items.0': { $exists: true } })
      .sort({ createdAt: -1 })
      .lean(),
  ]);

  const studentById = new Map(students.map((s) => [String(s._id), s]));
  const rawRows = [];

  for (const enr of enrollments) {
    const stu = enr.user ? studentById.get(String(enr.user)) : null;
    const isNotes = enr.itemType === 'product';
    const delivered = Boolean(enr.serviceDelivered || enr.deliveryStatus === 'delivered');
    rawRows.push({
      id: String(enr._id),
      recordType: 'enrollment',
      studentId: String(enr.user || enr._id),
      name: stu?.name || enr.fullName || 'Student',
      email: stu?.email || enr.email || '',
      phone: stu?.phone || enr.phone || '',
      paymentFor: isNotes ? 'Notes' : 'Internship',
      itemType: isNotes ? 'notes' : 'internship',
      itemTitle: enr.itemTitle || '-',
      amount: Number(enr.amount) || 0,
      paymentStatus: enr.paymentStatus || 'pending',
      serviceDelivered: delivered,
      deliveryStatus: delivered ? 'delivered' : 'pending',
      deliveredAt: enr.deliveredAt || null,
      createdAt: enr.createdAt || null,
    });
  }

  for (const ord of orders) {
    const stu = ord.userId ? studentById.get(String(ord.userId)) : null;
    const titles = (ord.items || []).map((i) => i.title).filter(Boolean).join(', ') || 'Notes Purchase';
    const hasInternship = (ord.items || []).some((i) => i.itemType === 'internship');
    const delivered = Boolean(ord.serviceDelivered || ord.deliveryStatus === 'delivered');
    rawRows.push({
      id: String(ord._id),
      recordType: 'order',
      studentId: String(ord.userId || ord._id),
      name: stu?.name || ord.customerName || 'Student',
      email: stu?.email || ord.customerEmail || '',
      phone: stu?.phone || ord.customerPhone || '',
      paymentFor: hasInternship ? 'Internship' : 'Notes',
      itemType: hasInternship ? 'internship' : 'notes',
      itemTitle: titles,
      amount: Number(ord.totalAmount) || 0,
      paymentStatus: normalizeOrderPaymentStatus(ord.paymentStatus),
      serviceDelivered: delivered,
      deliveryStatus: delivered ? 'delivered' : 'pending',
      deliveredAt: ord.deliveredAt || null,
      createdAt: ord.createdAt || null,
    });
  }

  rawRows.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

  const query = String(search || '').trim().toLowerCase();
  const filteredRows = rawRows.filter((row) => {
    if (itemType && itemType !== 'all' && row.itemType !== itemType) return false;
    if (paymentStatus && paymentStatus !== 'all' && row.paymentStatus !== paymentStatus) return false;
    if (deliveryStatus === 'delivered' && !row.serviceDelivered) return false;
    if ((deliveryStatus === 'undelivered' || deliveryStatus === 'pending') && row.serviceDelivered) {
      return false;
    }
    if (query) {
      const hay = `${row.name} ${row.email} ${row.phone} ${row.itemTitle} ${row.studentId}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  return {
    students,
    rows: filteredRows,
    summary: {
      totalStudents: students.length,
      totalRecords: filteredRows.length,
      verifiedCount: filteredRows.filter((r) => r.paymentStatus === 'verified').length,
      pendingCount: filteredRows.filter((r) => r.paymentStatus === 'pending').length,
      deliveredCount: filteredRows.filter((r) => r.serviceDelivered).length,
      notDeliveredCount: filteredRows.filter((r) => !r.serviceDelivered).length,
    },
  };
};

export const exportStudentsReportExcel = async (filters = {}) => {
  const { rows } = await getStudentsReport(filters);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Nexa Technoservices';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Students & Payments');
  sheet.columns = [
    { header: 'Student ID', key: 'studentId', width: 26 },
    { header: 'Name', key: 'name', width: 24 },
    { header: 'Email', key: 'email', width: 30 },
    { header: 'Mobile Number', key: 'phone', width: 16 },
    { header: 'Payment For', key: 'paymentFor', width: 14 },
    { header: 'Item Title', key: 'itemTitle', width: 32 },
    { header: 'Amount (INR)', key: 'amount', width: 14 },
    { header: 'Payment Status', key: 'paymentStatus', width: 16 },
    { header: 'Service Delivered', key: 'serviceDelivered', width: 18 },
    { header: 'Delivered Date', key: 'deliveredAt', width: 16 },
    { header: 'Payment / Order Date', key: 'createdAt', width: 20 },
  ];

  sheet.getRow(1).font = { bold: true };
  for (const r of rows) {
    const capStatus = r.paymentStatus.charAt(0).toUpperCase() + r.paymentStatus.slice(1);
    sheet.addRow({
      studentId: r.studentId,
      name: r.name,
      email: r.email,
      phone: r.phone || '-',
      paymentFor: r.paymentFor,
      itemTitle: r.itemTitle,
      amount: r.amount,
      paymentStatus: capStatus,
      serviceDelivered: r.serviceDelivered ? 'Yes' : 'No',
      deliveredAt: formatDateShort(r.deliveredAt),
      createdAt: formatDateShort(r.createdAt),
    });
  }

  return workbook.xlsx.writeBuffer();
};
