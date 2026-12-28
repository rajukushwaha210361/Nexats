import mongoose from 'mongoose';

const EMAIL_REGEX = /^\S+@\S+\.\S+$/;
const UTR_REGEX = /^\d{12}$/;

const isValidHttpUrl = (value) => {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

const sendValidationError = (res, message, details = []) =>
  res.status(400).json({
    status: 'error',
    message,
    ...(details.length > 0 ? { details } : {}),
  });

export const validateObjectIdParam = (paramName = 'id') => (req, res, next) => {
  const value = req.params[paramName];
  if (!mongoose.Types.ObjectId.isValid(value)) {
    return sendValidationError(res, `Invalid ${paramName} parameter.`);
  }
  return next();
};

export const validateRegister = (req, res, next) => {
  const { name, email, password } = req.body || {};
  const details = [];

  if (!name || String(name).trim().length < 2) {
    details.push('Name must be at least 2 characters.');
  }
  if (!email || !EMAIL_REGEX.test(String(email).trim())) {
    details.push('Please provide a valid email address.');
  }
  if (!password || String(password).length < 6) {
    details.push('Password must be at least 6 characters.');
  }

  if (details.length > 0) {
    return sendValidationError(res, details[0], details);
  }
  return next();
};

export const validateLogin = (req, res, next) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return sendValidationError(res, 'Email and password are required.');
  }
  if (!EMAIL_REGEX.test(String(email).trim())) {
    return sendValidationError(res, 'Please provide a valid email address.');
  }
  return next();
};

export const validateEnrollment = (req, res, next) => {
  const { fullName, certificateName, email, phone, portfolioUrl, itemType, itemId, internshipId, productId } =
    req.body || {};
  const details = [];

  const resolvedName = String(certificateName || fullName || '').trim();
  if (!resolvedName || resolvedName.length < 2) {
    details.push('Full name must be at least 2 characters.');
  }
  if (!email || !EMAIL_REGEX.test(String(email).trim())) {
    details.push('Please provide a valid email address.');
  }
  if (!phone || String(phone).trim().length < 7) {
    details.push('Please provide a valid phone number.');
  }
  if (portfolioUrl && !isValidHttpUrl(String(portfolioUrl).trim())) {
    details.push('GitHub / Portfolio URL must start with http:// or https://.');
  }

  const resolvedType = itemType || (internshipId ? 'internship' : productId ? 'product' : '');
  const resolvedId = itemId || internshipId || productId;
  if (!['internship', 'product'].includes(resolvedType) || !resolvedId) {
    details.push('Please specify a valid itemType ("internship" or "product") and itemId.');
  } else if (!mongoose.Types.ObjectId.isValid(resolvedId)) {
    details.push('Invalid itemId format.');
  }

  if (details.length > 0) {
    return sendValidationError(res, details[0], details);
  }
  return next();
};

export const validateSubmitPayment = (req, res, next) => {
  const { utrNumber, paymentMethod } = req.body || {};
  const cleanedUtr = String(utrNumber ?? '').trim().replace(/\s+/g, '');

  if (!UTR_REGEX.test(cleanedUtr)) {
    return sendValidationError(res, 'UTR / Transaction ID must be exactly 12 digits.');
  }
  if (paymentMethod !== undefined && !['upi_manual', 'gateway'].includes(paymentMethod)) {
    return sendValidationError(res, 'Invalid payment method.');
  }
  return next();
};

export const validateIssueCertificate = (req, res, next) => {
  const { enrollmentId, studentName, domain, programTitle, githubUrl } = req.body || {};
  const details = [];

  if (enrollmentId && !mongoose.Types.ObjectId.isValid(enrollmentId)) {
    details.push('Invalid enrollmentId format.');
  }
  if (!enrollmentId && (!studentName || !domain || !programTitle)) {
    details.push('studentName, domain, and programTitle are required when enrollmentId is omitted.');
  }
  if (githubUrl && !isValidHttpUrl(String(githubUrl).trim())) {
    details.push('GitHub URL must start with http:// or https://.');
  }

  if (details.length > 0) {
    return sendValidationError(res, details[0], details);
  }
  return next();
};

// Lightweight honeypot spam check for public forms (bots fill hidden `_hp` field)
export const checkHoneypot = (req, res, next) => {
  const trap = req.body?._hp || req.body?.website_hp;
  if (trap && String(trap).trim().length > 0) {
    return res.status(400).json({
      status: 'error',
      message: 'Spam check failed.',
    });
  }
  return next();
};
