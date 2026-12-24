import crypto from 'crypto';
import { OAuth2Client } from 'google-auth-library';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import Admin from '../../models/Admin.js';
import Employee from '../../models/Employee.js';
import Student from '../../models/Student.js';
import { verifyCaptchaChallenge } from '../../services/captcha.service.js';
import {
  sendEmailVerificationLink,
  sendUserIdRecoveryEmail,
  sendVerificationOtp,
  sendWelcomeEmail,
} from '../../services/email.service.js';
import { sendSmsOtp } from '../../services/sms.service.js';
import {
  attachRoleToDoc,
  ensureEmailUniqueAcrossRoles,
  findAccountByEmail,
  findAccountByIdAndRole,
  findAccountByPhone,
} from '../users/userLookup.js';
import RecoveryOtp from './recoveryOtp.model.js';

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const hashToken = (raw) => crypto.createHash('sha256').update(String(raw)).digest('hex');

export const sanitizeUser = (user) => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
  emailVerified: Boolean(user.emailVerified ?? user.isVerified),
  isVerified: Boolean(user.isVerified ?? user.emailVerified),
  phone: user.phone || '',
  role: user.role,
  permissions: Array.isArray(user.permissions) ? user.permissions : [],
  isActive: user.isActive !== false,
  createdBy: user.createdBy ? user.createdBy.toString() : null,
  avatar: user.avatar || user.profilePicture || '',
  avatarPublicId: user.avatarPublicId || '',
  profilePicture: user.profilePicture || user.avatar || '',
  lastLogin: user.lastLogin || null,
  academic: {
    college: user.academic?.college || '',
    university: user.academic?.university || '',
    degree: user.academic?.degree || '',
    branch: user.academic?.branch || '',
    currentYear: user.academic?.currentYear || '',
    graduationYear: user.academic?.graduationYear || '',
  },
  address: user.address || '',
  socials: {
    githubUrl: user.socials?.githubUrl || '',
    linkedinUrl: user.socials?.linkedinUrl || '',
    portfolioUrl: user.socials?.portfolioUrl || '',
  },
  notificationPreferences: {
    emailUpdates: user.notificationPreferences?.emailUpdates ?? true,
    taskReminders: user.notificationPreferences?.taskReminders ?? true,
    paymentAlerts: user.notificationPreferences?.paymentAlerts ?? true,
    marketingEmails: user.notificationPreferences?.marketingEmails ?? false,
  },
  privacySettings: {
    showGithubOnCertificate: user.privacySettings?.showGithubOnCertificate ?? true,
    showProfileToMentors: user.privacySettings?.showProfileToMentors ?? true,
  },
  pendingEmailChange: user.pendingEmailChange?.email
    ? {
        email: user.pendingEmailChange.email,
        expiresAt: user.pendingEmailChange.expiresAt,
      }
    : null,
  pendingPhoneChange: user.pendingPhoneChange?.phone
    ? {
        phone: user.pendingPhoneChange.phone,
        expiresAt: user.pendingPhoneChange.expiresAt,
      }
    : null,
  accountStatus: user.accountStatus || 'active',
  accountRequestReason: user.accountRequestReason || '',
  accountRequestedAt: user.accountRequestedAt || null,
  createdAt: user.createdAt,
});

const signToken = (user) => {
  if (!env.jwtSecret) {
    throw createHttpError(500, 'JWT_SECRET is not configured on the server.');
  }

  return jwt.sign({ id: user._id.toString(), role: user.role }, env.jwtSecret, {
    expiresIn: '7d',
  });
};

const recordLoginActivity = async (user, { ip = '', userAgent = '', success = true }) => {
  try {
    if (success) {
      user.lastLogin = new Date();
    }
    user.loginHistory = [
      { ip, userAgent: String(userAgent).slice(0, 200), success, loggedAt: new Date() },
      ...(user.loginHistory || []),
    ].slice(0, 20);
    await user.save();
  } catch {
    // Do not block auth on login history failure
  }
};

export const issueEmailVerification = async (user) => {
  const rawToken = crypto.randomBytes(24).toString('hex');
  user.emailVerificationTokenHash = hashToken(rawToken);
  user.emailVerificationExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  await user.save();

  const baseUrl = (env.frontendUrl || 'http://localhost:5173').replace(/\/+$/, '');
  const verifyUrl = `${baseUrl}/verify-email?token=${encodeURIComponent(rawToken)}`;
  await sendEmailVerificationLink({ to: user.email, fullName: user.name, verifyUrl });
  return { verifyUrl, ...(env.nodeEnv !== 'production' ? { devToken: rawToken } : {}) };
};

export const verifyEmailToken = async (rawToken) => {
  const token = String(rawToken || '').trim();
  if (!token) throw createHttpError(400, 'Verification token is required.');

  const user = await Student.findOne({
    emailVerificationTokenHash: hashToken(token),
    emailVerificationExpiresAt: { $gt: new Date() },
  }).select('+emailVerificationTokenHash');

  if (!user) throw createHttpError(400, 'Invalid or expired email verification token.');

  user.emailVerified = true;
  user.isVerified = true;
  user.emailVerificationTokenHash = '';
  user.emailVerificationExpiresAt = null;
  await user.save();
  return sanitizeUser(attachRoleToDoc(user, 'student'));
};

export const requestPasswordReset = async (rawIdentifier) => {
  const clean = String(rawIdentifier || '').trim().toLowerCase();
  const genericResponse = {
    message: 'If an account exists for that email, a password reset OTP has been sent.',
    cooldownSeconds: 60,
  };
  if (!clean) return genericResponse;

  let found = await findAccountByEmail(clean);
  if (!found && /^[0-9a-f]{24}$/i.test(clean)) {
    const [a, e, s] = await Promise.all([
      Admin.findById(clean),
      Employee.findById(clean),
      Student.findById(clean),
    ]);
    if (a) found = { doc: attachRoleToDoc(a, 'admin'), role: 'admin' };
    else if (e) found = { doc: attachRoleToDoc(e, 'employee'), role: 'employee' };
    else if (s) found = { doc: attachRoleToDoc(s, 'student'), role: 'student' };
  }
  if (!found) return genericResponse;

  const { doc: user, role: userRole } = found;
  if (user.isActive === false) return genericResponse;

  const normalizedEmail = user.email.toLowerCase();
  const recent = await RecoveryOtp.findOne({
    channel: 'email',
    identifier: normalizedEmail,
    cooldownUntil: { $gt: new Date() },
  });
  if (recent) {
    const waitSeconds = Math.ceil((recent.cooldownUntil.getTime() - Date.now()) / 1000);
    throw createHttpError(
      429,
      `Please wait ${waitSeconds} second(s) before requesting another OTP.`,
    );
  }

  const otp = String(crypto.randomInt(100000, 999999));
  const now = Date.now();
  await RecoveryOtp.deleteMany({ userId: user._id, channel: 'email' });
  await RecoveryOtp.create({
    userId: user._id,
    userRole,
    channel: 'email',
    identifier: normalizedEmail,
    otpHash: hashToken(otp),
    expiresAt: new Date(now + 10 * 60 * 1000),
    cooldownUntil: new Date(now + 60 * 1000),
    attempts: 0,
    verified: false,
  });

  await sendVerificationOtp({
    to: user.email,
    fullName: user.name,
    otp,
    purpose: 'password reset',
  });

  return {
    ...genericResponse,
    ...(env.nodeEnv !== 'production' ? { devOtp: otp } : {}),
  };
};

export const resetPasswordWithToken = async ({ email, otp, token, newPassword }) => {
  if (!newPassword || String(newPassword).length < 6) {
    throw createHttpError(400, 'New password must be at least 6 characters.');
  }

  // OTP-based reset flow (email + 6-digit OTP)
  if (email && otp) {
    const normalizedEmail = String(email).trim().toLowerCase();
    const cleanOtp = String(otp).trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      throw createHttpError(400, 'Please enter a valid 6-digit OTP.');
    }

    const record = await RecoveryOtp.findOne({
      channel: 'email',
      identifier: normalizedEmail,
      expiresAt: { $gt: new Date() },
    }).sort({ createdAt: -1 });

    if (!record) {
      throw createHttpError(400, 'OTP is invalid or has expired. Please request a new one.');
    }
    if (record.attempts >= 5) {
      throw createHttpError(429, 'Too many failed OTP attempts. Please request a new OTP.');
    }
    if (record.otpHash !== hashToken(cleanOtp)) {
      record.attempts += 1;
      await record.save();
      throw createHttpError(400, 'Incorrect OTP. Please check your email and try again.');
    }

    const user = await findAccountByIdAndRole(record.userId, record.userRole, '+password');
    if (!user) throw createHttpError(404, 'Account not found.');

    user.password = String(newPassword);
    user.passwordResetTokenHash = '';
    user.passwordResetExpiresAt = null;
    await user.save();
    await RecoveryOtp.deleteMany({ userId: record.userId });
    return sanitizeUser(user);
  }

  // Token-based reset fallback
  const rawToken = String(token || '').trim();
  if (!rawToken) {
    throw createHttpError(400, 'Valid email + OTP or reset token is required.');
  }

  const query = {
    passwordResetTokenHash: hashToken(rawToken),
    passwordResetExpiresAt: { $gt: new Date() },
  };
  const selectFields = '+passwordResetTokenHash +password';

  const [admin, employee, student] = await Promise.all([
    Admin.findOne(query).select(selectFields),
    Employee.findOne(query).select(selectFields),
    Student.findOne(query).select(selectFields),
  ]);

  const user = admin
    ? attachRoleToDoc(admin, 'admin')
    : employee
      ? attachRoleToDoc(employee, 'employee')
      : student
        ? attachRoleToDoc(student, 'student')
        : null;

  if (!user) throw createHttpError(400, 'Invalid or expired password reset token.');

  user.password = String(newPassword);
  user.passwordResetTokenHash = '';
  user.passwordResetExpiresAt = null;
  await user.save();
  return sanitizeUser(user);
};

export const requestUserIdRecovery = async ({ email, phone } = {}) => {
  const genericResponse = {
    message: 'If an account exists with this email, your User ID has been sent.',
  };

  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPhone = normalizePhoneDigits(phone || '');

  let found = null;
  if (cleanEmail) {
    found = await findAccountByEmail(cleanEmail);
  } else if (cleanPhone.length >= 7) {
    found = await findAccountByPhone(cleanPhone);
  }

  if (!found || found.doc.isActive === false) {
    return genericResponse;
  }

  const { doc: user, role } = found;
  await sendUserIdRecoveryEmail({
    to: user.email,
    fullName: user.name,
    userId: String(user._id),
    role,
  });

  return genericResponse;
};

export const registerUser = async (
  { name, email, password, captchaToken, captchaAnswer, externalToken },
  meta = {},
) => {
  await verifyCaptchaChallenge({ captchaToken, captchaAnswer, externalToken });

  if (!name || !email || !password) {
    throw createHttpError(400, 'Name, email, and password are required.');
  }
  if (String(password).length < 6) {
    throw createHttpError(400, 'Password must be at least 6 characters.');
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  await ensureEmailUniqueAcrossRoles(normalizedEmail);

  // Public registration ALWAYS creates a Student record (no auto-login / no JWT issued)
  const student = await Student.create({
    name: String(name).trim(),
    email: normalizedEmail,
    password: String(password),
    isActive: true,
    loginHistory: [],
  });
  attachRoleToDoc(student, 'student');

  issueEmailVerification(student).catch(() => {});
  sendWelcomeEmail({ to: student.email, fullName: student.name }).catch(() => {});

  return {
    message: 'Registration successful! Please login to continue.',
    user: sanitizeUser(student),
  };
};

export const loginUser = async (
  { email, password, captchaToken, captchaAnswer, externalToken },
  meta = {},
) => {
  await verifyCaptchaChallenge({ captchaToken, captchaAnswer, externalToken });

  if (!email || !password) {
    throw createHttpError(400, 'Email and password are required.');
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const found = await findAccountByEmail(normalizedEmail, { select: '+password' });
  if (!found) {
    throw createHttpError(401, 'Invalid email or password.');
  }

  const { doc: user } = found;
  if (user.isActive === false) {
    throw createHttpError(403, 'Your account has been deactivated. Please contact an administrator.');
  }

  if (!user.password) {
    throw createHttpError(400, 'This account uses Google Sign-In. Please click "Continue with Google".');
  }

  const isMatch = await user.comparePassword(String(password));
  if (!isMatch) {
    await recordLoginActivity(user, { ...meta, success: false });
    throw createHttpError(401, 'Invalid email or password.');
  }

  await recordLoginActivity(user, { ...meta, success: true });
  const token = signToken(user);
  return { token, user: sanitizeUser(user) };
};

export const changePassword = async (authUser, { currentPassword, newPassword }) => {
  if (!currentPassword || !newPassword) {
    throw createHttpError(400, 'Current password and new password are required.');
  }
  if (String(newPassword).length < 6) {
    throw createHttpError(400, 'New password must be at least 6 characters.');
  }

  const found = await findAccountByIdAndRole(authUser._id, authUser.role, { select: '+password' });
  if (!found) throw createHttpError(404, 'User not found.');

  const { doc: user } = found;
  const isMatch = await user.comparePassword(String(currentPassword));
  if (!isMatch) {
    throw createHttpError(400, 'Current password is incorrect.');
  }

  user.password = String(newPassword);
  await user.save();
  return { message: 'Password updated successfully.' };
};

// ---------------- GOOGLE OAUTH 2.0 LOGIN ----------------
export const loginWithGoogle = async (idToken, meta = {}) => {
  if (!env.googleClientId) {
    throw createHttpError(500, 'GOOGLE_CLIENT_ID is not configured on the server.');
  }
  if (!idToken) {
    throw createHttpError(400, 'Google ID token is required.');
  }

  const client = new OAuth2Client(env.googleClientId);
  let payload;
  try {
    const ticket = await client.verifyIdToken({
      idToken: String(idToken),
      audience: env.googleClientId,
    });
    payload = ticket.getPayload();
  } catch {
    throw createHttpError(401, 'Invalid or expired Google ID token.');
  }

  if (!payload?.email || !payload.email_verified) {
    throw createHttpError(400, 'Google account email is not verified.');
  }

  const normalizedEmail = String(payload.email).trim().toLowerCase();
  const found = await findAccountByEmail(normalizedEmail);
  let user = found?.doc || null;

  if (!user) {
    // New Google users ALWAYS start in the Student collection
    user = await Student.create({
      name: String(payload.name || normalizedEmail.split('@')[0]).trim(),
      email: normalizedEmail,
      authProvider: 'google',
      googleId: String(payload.sub || ''),
      avatar: payload.picture || '',
      profilePicture: payload.picture || '',
      isActive: true,
      isVerified: true,
      emailVerified: true,
      lastLogin: new Date(),
      loginHistory: [
        {
          ip: meta.ip || '',
          userAgent: String(meta.userAgent || '').slice(0, 200),
          success: true,
          loggedAt: new Date(),
        },
      ],
    });
    attachRoleToDoc(user, 'student');
  } else {
    if (user.isActive === false) {
      throw createHttpError(
        403,
        'Your account has been deactivated. Please contact an administrator.',
      );
    }
    if (found.role === 'student') {
      if (!user.googleId && payload.sub) user.googleId = String(payload.sub);
      user.isVerified = true;
      user.emailVerified = true;
    }
    await recordLoginActivity(user, { ...meta, success: true });
  }

  const token = signToken(user);
  return { token, user: sanitizeUser(user) };
};

// ---------------- FORGOT ID / PASSWORD OTP RECOVERY ----------------
const maskEmailHint = (email = '') => {
  const [local, domain] = String(email).split('@');
  if (!local || !domain) return '***';
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${'*'.repeat(Math.max(2, local.length - visible.length))}@${domain}`;
};

const normalizePhoneDigits = (value = '') => String(value).replace(/\D/g, '').slice(-10);

export const requestRecoveryOtp = async ({
  channel,
  identifier,
  captchaToken,
  captchaAnswer,
  externalToken,
}) => {
  await verifyCaptchaChallenge({ captchaToken, captchaAnswer, externalToken });

  if (!['email', 'mobile'].includes(channel)) {
    throw createHttpError(400, 'Channel must be "email" or "mobile".');
  }

  const cleanIdentifier = String(identifier || '').trim().toLowerCase();
  if (!cleanIdentifier) {
    throw createHttpError(
      400,
      channel === 'email' ? 'Email address is required.' : 'Mobile number is required.',
    );
  }

  const normalizedKey =
    channel === 'mobile' ? normalizePhoneDigits(cleanIdentifier) : cleanIdentifier;
  if (channel === 'mobile' && normalizedKey.length < 7) {
    throw createHttpError(400, 'Please enter a valid mobile number.');
  }

  const found =
    channel === 'email'
      ? await findAccountByEmail(cleanIdentifier)
      : await findAccountByPhone(normalizedKey);

  if (!found) {
    throw createHttpError(
      404,
      channel === 'email'
        ? 'This email is not registered with Nexa Technoservices.'
        : 'This mobile number is not registered with Nexa Technoservices.',
    );
  }

  if (found.doc.isActive === false) {
    throw createHttpError(
      403,
      'Your account has been deactivated. Please contact an administrator.',
    );
  }

  const recent = await RecoveryOtp.findOne({
    channel,
    identifier: normalizedKey,
    cooldownUntil: { $gt: new Date() },
  });
  if (recent) {
    const waitSeconds = Math.ceil((recent.cooldownUntil.getTime() - Date.now()) / 1000);
    throw createHttpError(
      429,
      `Please wait ${waitSeconds} second(s) before requesting another OTP.`,
    );
  }

  const { doc: user, role: userRole } = found;
  const otp = String(crypto.randomInt(100000, 999999));
  const now = Date.now();
  await RecoveryOtp.deleteMany({ userId: user._id, channel });

  await RecoveryOtp.create({
    userId: user._id,
    userRole,
    channel,
    identifier: normalizedKey,
    otpHash: hashToken(otp),
    expiresAt: new Date(now + 10 * 60 * 1000),
    cooldownUntil: new Date(now + 60 * 1000),
    attempts: 0,
    verified: false,
  });

  if (channel === 'email') {
    await sendVerificationOtp({
      to: user.email,
      fullName: user.name,
      otp,
      purpose: 'account & password recovery',
    });
  } else {
    await sendSmsOtp({ phone: user.phone, otp });
  }

  return {
    message:
      channel === 'email'
        ? 'A 6-digit recovery OTP has been sent to your registered email.'
        : 'A 6-digit recovery OTP has been sent to your registered mobile number.',
    cooldownSeconds: 60,
  };
};

export const verifyRecoveryOtp = async ({ channel, identifier, otp }) => {
  if (!['email', 'mobile'].includes(channel) || !identifier || !otp) {
    throw createHttpError(400, 'channel, identifier, and 6-digit otp are required.');
  }

  const cleanIdentifier = String(identifier).trim().toLowerCase();
  const normalizedKey =
    channel === 'mobile' ? normalizePhoneDigits(cleanIdentifier) : cleanIdentifier;

  const record = await RecoveryOtp.findOne({ channel, identifier: normalizedKey }).sort({
    createdAt: -1,
  });
  if (!record || record.expiresAt <= new Date()) {
    throw createHttpError(400, 'OTP is invalid or has expired. Please request a new OTP.');
  }

  if (record.attempts >= 5) {
    throw createHttpError(
      429,
      'Maximum OTP verification attempts (5) exceeded. Please request a new OTP.',
    );
  }

  if (record.otpHash !== hashToken(String(otp).trim())) {
    record.attempts += 1;
    await record.save();
    throw createHttpError(
      400,
      `Incorrect OTP. ${Math.max(0, 5 - record.attempts)} attempt(s) remaining.`,
    );
  }

  const resetToken = crypto.randomBytes(24).toString('hex');
  record.verified = true;
  record.resetTokenHash = hashToken(resetToken);
  record.resetTokenExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
  await record.save();

  const found = await findAccountByIdAndRole(record.userId, record.userRole, {
    select: 'email name',
  });
  return {
    verified: true,
    resetToken,
    maskedEmailHint: maskEmailHint(found?.doc?.email || ''),
  };
};

export const resetPasswordWithOtpToken = async ({ resetToken, newPassword }) => {
  if (!resetToken || !newPassword || String(newPassword).length < 6) {
    throw createHttpError(400, 'Valid resetToken and newPassword (6+ chars) are required.');
  }

  const record = await RecoveryOtp.findOne({
    verified: true,
    resetTokenHash: hashToken(String(resetToken).trim()),
    resetTokenExpiresAt: { $gt: new Date() },
  });
  if (!record) {
    throw createHttpError(400, 'Recovery session expired or invalid. Please verify OTP again.');
  }

  const found = await findAccountByIdAndRole(record.userId, record.userRole, {
    select: '+password',
  });
  if (!found) throw createHttpError(404, 'User not found.');

  found.doc.password = String(newPassword);
  await found.doc.save();
  await RecoveryOtp.deleteMany({ userId: found.doc._id });

  return { message: 'Password reset successfully. You can now sign in.' };
};
