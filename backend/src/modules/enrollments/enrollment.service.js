import {
  sendPaymentSubmittedConfirmation,
  sendRegistrationConfirmation,
} from '../../services/email.service.js';
import Internship from '../internships/internship.model.js';
import Product from '../products/product.model.js';
import Enrollment from './enrollment.model.js';

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

export const createEnrollment = async (payload, user = null) => {
  const {
    fullName,
    email,
    phone,
    portfolioUrl = '',
    itemType,
    itemId,
    internshipId,
    productId,
  } = payload;

  const resolvedFullName = user?.name ? String(user.name).trim() : String(fullName || '').trim();
  const resolvedEmail = user?.email
    ? String(user.email).trim().toLowerCase()
    : String(email || '').trim().toLowerCase();

  if (!resolvedFullName || !resolvedEmail || !phone) {
    throw createHttpError(400, 'Full name, email, and phone number are required.');
  }

  let resolvedType = itemType;
  let resolvedId = itemId;

  if (!resolvedType) {
    if (internshipId) {
      resolvedType = 'internship';
      resolvedId = internshipId;
    } else if (productId) {
      resolvedType = 'product';
      resolvedId = productId;
    }
  }

  if (!['internship', 'product'].includes(resolvedType) || !resolvedId) {
    throw createHttpError(
      400,
      'Please specify a valid itemType ("internship" or "product") and itemId.',
    );
  }

  let item;
  let internshipRef = null;
  let productRef = null;
  let amount = 0;

  if (resolvedType === 'internship') {
    item = await Internship.findById(resolvedId);
    if (!item || !item.isActive) {
      throw createHttpError(404, 'Selected internship was not found or is no longer active.');
    }
    internshipRef = item._id;
    amount = item.fee;

    if (user?._id) {
      const existingEnrollment = await Enrollment.findOne({
        user: user._id,
        itemType: 'internship',
        internship: internshipRef,
        status: { $ne: 'cancelled' },
      });
      if (existingEnrollment) {
        throw createHttpError(409, 'You are already enrolled in this internship.');
      }
    }
  } else {
    item = await Product.findById(resolvedId);
    if (!item || !item.isActive) {
      throw createHttpError(404, 'Selected product was not found or is no longer active.');
    }
    productRef = item._id;
    amount = item.price;
  }

  let enrollment;
  try {
    enrollment = await Enrollment.create({
      fullName: resolvedFullName,
      email: resolvedEmail,
      phone: String(phone).trim(),
      portfolioUrl: String(portfolioUrl || '').trim(),
      itemType: resolvedType,
      internship: internshipRef,
      product: productRef,
      itemTitle: item.title,
      amount,
      // Strictly force pending on creation; only Admin/Employee verification can mark verified
      paymentStatus: 'pending',
      verifiedAt: null,
      verifiedBy: null,
      user: user ? user._id : null,
      status: 'pending',
      certificateStatus: 'locked',
    });
  } catch (error) {
    if (error.code === 11000 && resolvedType === 'internship') {
      throw createHttpError(409, 'You are already enrolled in this internship.');
    }
    throw error;
  }

  // Non-blocking transactional email (skips gracefully when SMTP is unconfigured)
  sendRegistrationConfirmation({
    to: enrollment.email,
    fullName: enrollment.fullName,
    itemTitle: enrollment.itemTitle,
    amount: enrollment.amount,
    enrollmentId: enrollment._id.toString(),
  }).catch(() => {});

  sendPaymentSubmittedConfirmation({
    to: enrollment.email,
    fullName: enrollment.fullName,
    itemTitle: enrollment.itemTitle,
    amount: enrollment.amount,
    utrNumber: enrollment.utrNumber,
    enrollmentId: enrollment._id.toString(),
  }).catch(() => {});

  return enrollment;
};

export const listMyEnrollments = async (user) => {
  return Enrollment.find({
    user: user._id,
  }).sort({ createdAt: -1 });
};

export const listAllEnrollments = async ({ status, itemType } = {}) => {
  const filter = {};
  if (status) filter.status = status;
  if (itemType) filter.itemType = itemType;
  return Enrollment.find(filter).sort({ createdAt: -1 });
};

export const updateEnrollmentStatus = async (id, status) => {
  const allowed = ['pending', 'confirmed', 'completed', 'cancelled'];
  if (!allowed.includes(status)) {
    throw createHttpError(400, `Status must be one of: ${allowed.join(', ')}`);
  }

  const enrollment = await Enrollment.findByIdAndUpdate(
    id,
    { status },
    { new: true, runValidators: true },
  );
  if (!enrollment) {
    throw createHttpError(404, 'Enrollment not found.');
  }
  sendPaymentSubmittedConfirmation({
    to: enrollment.email,
    fullName: enrollment.fullName,
    itemTitle: enrollment.itemTitle,
    amount: enrollment.amount,
    utrNumber: enrollment.utrNumber,
    enrollmentId: enrollment._id.toString(),
  }).catch(() => {});

  return enrollment;
};

export const submitEnrollmentPayment = async (id, { utrNumber, paymentMethod = 'upi_manual' }, user = null) => {
  const cleanedUtr = String(utrNumber ?? '').trim().replace(/\s+/g, '');
  if (!/^\d{12}$/.test(cleanedUtr)) {
    throw createHttpError(400, 'UTR / Transaction ID must be exactly 12 digits.');
  }

  if (!['upi_manual', 'gateway'].includes(paymentMethod)) {
    throw createHttpError(400, 'Invalid payment method.');
  }

  const enrollment = await Enrollment.findById(id);
  if (!enrollment) {
    throw createHttpError(404, 'Enrollment not found.');
  }

  if (
    enrollment.user &&
    user &&
    user.role !== 'admin' &&
    enrollment.user.toString() !== user._id.toString()
  ) {
    throw createHttpError(403, 'You are not allowed to submit payment for this enrollment.');
  }

  if (enrollment.paymentStatus === 'verified') {
    throw createHttpError(400, 'Payment for this enrollment has already been verified.');
  }

  const duplicate = await Enrollment.findOne({
    utrNumber: cleanedUtr,
    _id: { $ne: enrollment._id },
  });
  if (duplicate) {
    throw createHttpError(
      409,
      'This UTR number has already been submitted for another enrollment.',
    );
  }

  enrollment.utrNumber = cleanedUtr;
  enrollment.paymentMethod = paymentMethod;
  enrollment.paymentStatus = 'pending';
  enrollment.paymentSubmittedAt = new Date();
  enrollment.verifiedBy = null;
  enrollment.verifiedAt = null;

  try {
    await enrollment.save();
  } catch (error) {
    if (error.code === 11000) {
      throw createHttpError(
        409,
        'This UTR number has already been submitted for another enrollment.',
      );
    }
    throw error;
  }

  sendPaymentSubmittedConfirmation({
    to: enrollment.email,
    fullName: enrollment.fullName,
    itemTitle: enrollment.itemTitle,
    amount: enrollment.amount,
    utrNumber: enrollment.utrNumber,
    enrollmentId: enrollment._id.toString(),
  }).catch(() => {});

  return enrollment;
};
