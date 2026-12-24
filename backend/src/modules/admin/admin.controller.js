import { EMPLOYEE_PERMISSIONS } from '../../middleware/role.middleware.js';
import { logAudit } from '../../services/audit.service.js';
import {
  createEmployee,
  deleteEmployee,
  deleteRevokedCertificate,
  deleteUserAccount,
  exportStudentsReportExcel,
  generateDatabaseBackup,
  getAdminStats,
  getOrCreateSettings,
  getStudentsReport,
  getSystemHealth,
  listAdminCertificates,
  listAdminEnrollments,
  listAllUsers,
  listAuditLogs,
  listEmployees,
  reissueCertificate,
  restoreCertificate,
  reviewEnrollmentPayment,
  revokeCertificate,
  setEmployeeStatus,
  setUserStatus,
  updateEmployee,
  updateSettings,
} from './admin.service.js';

export const stats = async (_req, res, next) => {
  try {
    const data = await getAdminStats();
    return res.status(200).json({ stats: data });
  } catch (error) {
    return next(error);
  }
};

export const getEnrollments = async (req, res, next) => {
  try {
    const enrollments = await listAdminEnrollments({
      status: req.query.status?.trim() || undefined,
      paymentStatus: req.query.paymentStatus?.trim() || undefined,
      itemType: req.query.itemType?.trim() || undefined,
      hasUtr: req.query.hasUtr || undefined,
      search: req.query.search?.trim() || undefined,
    });
    return res.status(200).json({ enrollments });
  } catch (error) {
    return next(error);
  }
};

export const verifyPayment = async (req, res, next) => {
  try {
    const enrollment = await reviewEnrollmentPayment(req.params.id, req.body || {}, req.user);
    logAudit({
      req,
      action:
        enrollment.paymentStatus === 'verified' ? 'payment.verified' : 'payment.rejected',
      targetEntity: 'Enrollment',
      targetId: enrollment._id,
      metadata: { amount: enrollment.amount, utrNumber: enrollment.utrNumber },
    });
    return res.status(200).json({ enrollment });
  } catch (error) {
    return next(error);
  }
};

export const getCertificates = async (req, res, next) => {
  try {
    const certificates = await listAdminCertificates({
      status: req.query.status?.trim() || undefined,
      search: req.query.search?.trim() || undefined,
    });
    return res.status(200).json({ certificates });
  } catch (error) {
    return next(error);
  }
};

export const revoke = async (req, res, next) => {
  try {
    const certificate = await revokeCertificate(req.params.id);
    logAudit({
      req,
      action: 'certificate.revoked',
      targetEntity: 'Certificate',
      targetId: certificate.certId,
      metadata: { studentName: certificate.studentName },
    });
    return res.status(200).json({ certificate });
  } catch (error) {
    return next(error);
  }
};

export const reissue = async (req, res, next) => {
  try {
    const result = await reissueCertificate(req.params.id, req.body || {}, req.user);
    logAudit({
      req,
      action: 'certificate.reissued',
      targetEntity: 'Certificate',
      targetId: result.certificate.certId,
      metadata: { previousCertId: result.previousCertificate.certId },
    });
    return res.status(201).json(result);
  } catch (error) {
    return next(error);
  }
};

export const restore = async (req, res, next) => {
  try {
    const certificate = await restoreCertificate(req.params.id);
    logAudit({
      req,
      action: 'certificate.restored',
      targetEntity: 'Certificate',
      targetId: certificate.certId,
    });
    return res.status(200).json({ certificate });
  } catch (error) {
    return next(error);
  }
};

export const removeRevokedCertificate = async (req, res, next) => {
  try {
    const result = await deleteRevokedCertificate(req.params.id);
    logAudit({
      req,
      action: 'certificate.deleted',
      targetEntity: 'Certificate',
      targetId: result.deletedCertId,
    });
    return res.status(200).json(result);
  } catch (error) {
    return next(error);
  }
};

// ---------------- EMPLOYEE MANAGEMENT ----------------
export const getPermissionsList = (_req, res) => {
  return res.status(200).json({ permissions: EMPLOYEE_PERMISSIONS });
};

export const getEmployees = async (req, res, next) => {
  try {
    const employees = await listEmployees({
      search: req.query.search?.trim() || undefined,
      isActive: req.query.isActive,
    });
    return res.status(200).json({ employees, availablePermissions: EMPLOYEE_PERMISSIONS });
  } catch (error) {
    return next(error);
  }
};

export const addEmployee = async (req, res, next) => {
  try {
    const employee = await createEmployee(req.body || {}, req.user);
    logAudit({
      req,
      action: 'employee.created',
      targetEntity: 'User',
      targetId: employee.id,
      metadata: { email: employee.email, permissions: employee.permissions },
    });
    return res.status(201).json({ employee });
  } catch (error) {
    return next(error);
  }
};

export const patchEmployee = async (req, res, next) => {
  try {
    const employee = await updateEmployee(req.params.id, req.body || {});
    logAudit({
      req,
      action: 'employee.updated',
      targetEntity: 'User',
      targetId: employee.id,
      metadata: { permissions: employee.permissions, isActive: employee.isActive },
    });
    return res.status(200).json({ employee });
  } catch (error) {
    return next(error);
  }
};

export const toggleEmployeeStatus = async (req, res, next) => {
  try {
    const employee = await setEmployeeStatus(req.params.id, req.body?.isActive);
    logAudit({
      req,
      action: employee.isActive ? 'employee.activated' : 'employee.deactivated',
      targetEntity: 'User',
      targetId: employee.id,
    });
    return res.status(200).json({ employee });
  } catch (error) {
    return next(error);
  }
};

export const removeEmployee = async (req, res, next) => {
  try {
    const result = await deleteEmployee(req.params.id, req.user);
    logAudit({
      req,
      action: 'employee.deleted',
      targetEntity: 'User',
      targetId: result.deletedId,
      metadata: { email: result.email },
    });
    return res.status(200).json(result);
  } catch (error) {
    return next(error);
  }
};

// ---------------- UNIFIED USER MANAGEMENT ----------------
export const getAllUsers = async (req, res, next) => {
  try {
    const users = await listAllUsers({
      role: req.query.role?.trim() || undefined,
      search: req.query.search?.trim() || undefined,
      isActive: req.query.isActive,
    });
    return res.status(200).json({ users, availablePermissions: EMPLOYEE_PERMISSIONS });
  } catch (error) {
    return next(error);
  }
};

export const toggleAnyUserStatus = async (req, res, next) => {
  try {
    const user = await setUserStatus(req.params.id, req.body?.isActive, req.user);
    logAudit({
      req,
      action: user.isActive ? 'user.activated' : 'user.deactivated',
      targetEntity: 'User',
      targetId: user.id,
      metadata: { role: user.role },
    });
    return res.status(200).json({ user });
  } catch (error) {
    return next(error);
  }
};

export const removeAnyUser = async (req, res, next) => {
  try {
    const result = await deleteUserAccount(req.params.id, req.user);
    logAudit({
      req,
      action: 'user.deleted',
      targetEntity: 'User',
      targetId: result.deletedId,
      metadata: { email: result.email, role: result.role },
    });
    return res.status(200).json(result);
  } catch (error) {
    return next(error);
  }
};

// ---------------- SYSTEM AUDIT LOGS, SETTINGS, HEALTH & BACKUPS ----------------
export const getAuditLogs = async (req, res, next) => {
  try {
    const logs = await listAuditLogs({
      action: req.query.action?.trim() || undefined,
      targetEntity: req.query.targetEntity?.trim() || undefined,
      search: req.query.search?.trim() || undefined,
      limit: req.query.limit,
    });
    return res.status(200).json({ logs });
  } catch (error) {
    return next(error);
  }
};

export const getSettings = async (_req, res, next) => {
  try {
    const settings = await getOrCreateSettings();
    return res.status(200).json({ settings });
  } catch (error) {
    return next(error);
  }
};

export const patchSettings = async (req, res, next) => {
  try {
    const settings = await updateSettings(req.body || {}, req.user);
    logAudit({
      req,
      action: 'settings.updated',
      targetEntity: 'Settings',
      targetId: settings._id,
    });
    return res.status(200).json({ settings });
  } catch (error) {
    return next(error);
  }
};

export const getHealth = async (_req, res, next) => {
  try {
    const health = await getSystemHealth();
    return res.status(200).json({ health });
  } catch (error) {
    return next(error);
  }
};

export const exportBackup = async (req, res, next) => {
  try {
    const backup = await generateDatabaseBackup();
    logAudit({
      req,
      action: 'backup.exported',
      targetEntity: 'Database',
      metadata: { counts: backup.counts },
    });
    res.setHeader('Content-Type', 'application/json');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="nexats-backup-${new Date().toISOString().slice(0, 10)}.json"`,
    );
    return res.status(200).send(JSON.stringify(backup, null, 2));
  } catch (error) {
    return next(error);
  }
};

// ---------------- STUDENTS REPORT, DELIVERY TOGGLE & EXCEL EXPORT ----------------
export const studentsReport = async (req, res, next) => {
  try {
    const report = await getStudentsReport({
      itemType: req.query.itemType || 'all',
      paymentStatus: req.query.paymentStatus || 'all',
      deliveryStatus: req.query.deliveryStatus || 'all',
      search: req.query.search || '',
    });
    return res.status(200).json(report);
  } catch (error) {
    return next(error);
  }
};

export const exportStudentsExcel = async (req, res, next) => {
  try {
    const buffer = await exportStudentsReportExcel({
      itemType: req.query.itemType || 'all',
      paymentStatus: req.query.paymentStatus || 'all',
      deliveryStatus: req.query.deliveryStatus || 'all',
      search: req.query.search || '',
    });
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', 'attachment; filename="nexa-students-report.xlsx"');
    return res.status(200).send(Buffer.from(buffer));
  } catch (error) {
    return next(error);
  }
};
