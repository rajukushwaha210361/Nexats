import Admin from '../../models/Admin.js';
import Employee from '../../models/Employee.js';
import Student from '../../models/Student.js';

export const USER_ROLES = ['admin', 'employee', 'student'];

export const MODEL_BY_ROLE = {
  admin: Admin,
  employee: Employee,
  student: Student,
};

export const getModelForRole = (role) => MODEL_BY_ROLE[role] || null;

export const attachRoleToDoc = (doc, role) => {
  if (!doc) return null;
  if (!doc.role) {
    doc.role = role;
  }
  return doc;
};

/**
 * Look up an account by email across Admin, Employee, and Student collections.
 */
export const findAccountByEmail = async (rawEmail, { select = '' } = {}) => {
  const email = String(rawEmail || '').trim().toLowerCase();
  if (!email) return null;

  const qAdmin = Admin.findOne({ email });
  const qEmp = Employee.findOne({ email });
  const qStu = Student.findOne({ email });

  if (select) {
    qAdmin.select(select);
    qEmp.select(select);
    qStu.select(select);
  }

  const [admin, employee, student] = await Promise.all([qAdmin, qEmp, qStu]);
  if (admin) return { doc: attachRoleToDoc(admin, 'admin'), role: 'admin', Model: Admin };
  if (employee) return { doc: attachRoleToDoc(employee, 'employee'), role: 'employee', Model: Employee };
  if (student) return { doc: attachRoleToDoc(student, 'student'), role: 'student', Model: Student };
  return null;
};

/**
 * Look up an account by phone across Admin, Employee, and Student collections.
 */
export const findAccountByPhone = async (rawPhone) => {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return null;
  const tail10 = digits.slice(-10);
  const query = {
    $or: [{ phone: rawPhone }, { phone: new RegExp(`${tail10}$`) }],
  };

  const [admin, employee, student] = await Promise.all([
    Admin.findOne(query),
    Employee.findOne(query),
    Student.findOne(query),
  ]);

  if (admin) return { doc: attachRoleToDoc(admin, 'admin'), role: 'admin', Model: Admin };
  if (employee) return { doc: attachRoleToDoc(employee, 'employee'), role: 'employee', Model: Employee };
  if (student) return { doc: attachRoleToDoc(student, 'student'), role: 'student', Model: Student };
  return null;
};

/**
 * Look up an account by ID and optional role.
 */
export const findAccountByIdAndRole = async (id, role = null, { select = '' } = {}) => {
  if (!id) return null;
  if (role && MODEL_BY_ROLE[role]) {
    const Model = MODEL_BY_ROLE[role];
    const query = Model.findById(id);
    if (select) query.select(select);
    const doc = await query;
    return doc ? { doc: attachRoleToDoc(doc, role), role, Model } : null;
  }

  const qAdmin = Admin.findById(id);
  const qEmp = Employee.findById(id);
  const qStu = Student.findById(id);
  if (select) {
    qAdmin.select(select);
    qEmp.select(select);
    qStu.select(select);
  }
  const [admin, employee, student] = await Promise.all([qAdmin, qEmp, qStu]);
  if (admin) return { doc: attachRoleToDoc(admin, 'admin'), role: 'admin', Model: Admin };
  if (employee) return { doc: attachRoleToDoc(employee, 'employee'), role: 'employee', Model: Employee };
  if (student) return { doc: attachRoleToDoc(student, 'student'), role: 'student', Model: Student };
  return null;
};

/**
 * Ensures an email does not already exist in ANY of the three collections.
 */
export const ensureEmailUniqueAcrossRoles = async (
  rawEmail,
  { excludeId = null, excludeRole = null } = {},
) => {
  const email = String(rawEmail || '').trim().toLowerCase();
  if (!email) return;

  const checks = Object.entries(MODEL_BY_ROLE).map(async ([role, Model]) => {
    const query = { email };
    if (excludeId && (!excludeRole || excludeRole === role)) {
      query._id = { $ne: excludeId };
    }
    const existing = await Model.findOne(query).select('_id').lean();
    return existing ? role : null;
  });

  const hits = (await Promise.all(checks)).filter(Boolean);
  if (hits.length > 0) {
    const error = new Error('An account with this email already exists.');
    error.statusCode = 409;
    throw error;
  }
};
