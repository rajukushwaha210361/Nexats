export const EMPLOYEE_PERMISSIONS = [
  'manage_internships',
  'review_tasks',
  'manage_notes',
  'manage_certificates',
  'manage_tickets',
  'manage_careers',
];

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

/**
 * Strictly restricts access to one or more roles: 'admin', 'employee', 'student'.
 */
export const authorizeRoles = (...allowedRoles) => (req, _res, next) => {
  if (!req.user) {
    return next(createHttpError(401, 'Authentication required.'));
  }

  if (req.user.isActive === false) {
    return next(createHttpError(403, 'Account is deactivated.'));
  }

  if (!allowedRoles.includes(req.user.role)) {
    return next(createHttpError(403, 'Forbidden: insufficient role permissions.'));
  }

  return next();
};

/**
 * Allows `admin` always, allows `employee` only if their permissions array includes
 * `permissionName`, and strictly denies `student` (403).
 */
export const requirePermission = (permissionName) => (req, _res, next) => {
  if (!req.user) {
    return next(createHttpError(401, 'Authentication required.'));
  }

  if (req.user.isActive === false) {
    return next(createHttpError(403, 'Account is deactivated.'));
  }

  if (req.user.role === 'admin') {
    return next();
  }

  if (
    req.user.role === 'employee' &&
    Array.isArray(req.user.permissions) &&
    req.user.permissions.includes(permissionName)
  ) {
    return next();
  }

  return next(
    createHttpError(403, `Forbidden: missing required permission "${permissionName}".`),
  );
};

// Compatibility exports used by existing route modules
export const requireRole = authorizeRoles;
export const adminOnly = authorizeRoles('admin');
export const employeeOrAdmin = authorizeRoles('admin', 'employee');
export const studentOnly = authorizeRoles('student');

/**
 * Blocks authenticated admin and employee accounts from purchasing, placing orders,
 * initiating payments, or enrolling in internships/courses.
 * Safe to use with both `authenticate` and `optionalAuthenticate`.
 */
export const studentOnlyAction = (req, _res, next) => {
  if (req.user && req.user.role !== 'student') {
    return next(createHttpError(403, 'Only student accounts can purchase or enroll.'));
  }
  return next();
};
