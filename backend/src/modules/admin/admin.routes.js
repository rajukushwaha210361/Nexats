import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware.js';
import { authorizeRoles } from '../../middleware/role.middleware.js';
import { validateObjectIdParam } from '../../middleware/validate.middleware.js';
import {
  getAdminHome,
  patchAdminHomeSection,
  putAdminHome,
} from '../home/home.controller.js';
import {
  getAdminPages,
  putAdminPage,
  putAdminSiteSettings,
} from '../site/site.controller.js';
import {
  addEmployee,
  exportBackup,
  exportStudentsExcel,
  getAllUsers,
  getAuditLogs,
  getCertificates,
  getEmployees,
  getEnrollments,
  getHealth,
  getPermissionsList,
  getSettings,
  patchEmployee,
  patchSettings,
  reissue,
  removeAnyUser,
  removeEmployee,
  removeRevokedCertificate,
  restore,
  revoke,
  stats,
  studentsReport,
  toggleAnyUserStatus,
  toggleEmployeeStatus,
  verifyPayment,
} from './admin.controller.js';

const router = Router();

// Accessible to Admin and authorized Employee roles for Students & Payments + Delivery Tracking
router.get(
  '/students-report',
  authenticate,
  authorizeRoles('admin', 'employee'),
  studentsReport,
);
router.get(
  '/students-report/export',
  authenticate,
  authorizeRoles('admin', 'employee'),
  exportStudentsExcel,
);

// Strictly ADMIN ONLY — employees and students receive 403
router.use(authenticate, authorizeRoles('admin'));

router.get('/stats', stats);
router.get('/permissions', getPermissionsList);

// System Audit Logs, Settings, Health & Backups
router.get('/home', getAdminHome);
router.put('/home', putAdminHome);
router.patch('/home/:section', patchAdminHomeSection);
router.put('/site/settings', putAdminSiteSettings);
router.get('/pages', getAdminPages);
router.put('/pages/:slug', putAdminPage);
router.get('/audit-logs', getAuditLogs);
router.get('/settings', getSettings);
router.put('/settings', patchSettings);
router.get('/health', getHealth);
router.get('/backups/export', exportBackup);

// Employee accounts & granular permissions
router.get('/employees', getEmployees);
router.post('/employees', addEmployee);
router.patch('/employees/:id', validateObjectIdParam('id'), patchEmployee);
router.patch('/employees/:id/status', validateObjectIdParam('id'), toggleEmployeeStatus);
router.delete('/employees/:id', validateObjectIdParam('id'), removeEmployee);

// Unified User Management (students, employees, other admins)
router.get('/users', getAllUsers);
router.patch('/users/:id/status', validateObjectIdParam('id'), toggleAnyUserStatus);
router.delete('/users/:id', validateObjectIdParam('id'), removeAnyUser);

// Enrollments & Payments
router.get('/enrollments', getEnrollments);
router.patch('/enrollments/:id/verify-payment', validateObjectIdParam('id'), verifyPayment);

// Certificates
router.get('/certificates', getCertificates);
router.post('/certificates/:id/revoke', revoke);
router.patch('/certificates/:id/revoke', revoke);
router.post('/certificates/:id/reissue', reissue);
router.post('/certificates/:id/restore', restore);
router.delete('/certificates/:id', removeRevokedCertificate);

export default router;
