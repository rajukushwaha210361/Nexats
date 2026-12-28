import {
  computeOfferDates,
  generateOfferLetterPdf,
  toTitleCase,
} from '../../../utils/generateOfferLetter.js';
import {
  sendOfferLetterEmail,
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
    certificateName,
    email,
    phone,
    portfolioUrl = '',
    itemType,
    itemId,
    internshipId,
    productId,
  } = payload;

  const rawCertName = String(certificateName || fullName || user?.name || '').trim();
  const resolvedFullName = rawCertName ? toTitleCase(rawCertName) : '';
  const resolvedEmail = user?.email
    ? String(user.email).trim().toLowerCase()
    : String(email || '').trim().toLowerCase();

  if (!resolvedFullName || resolvedFullName.length < 2 || !resolvedEmail || !phone) {
    throw createHttpError(400, 'Full name (minimum 2 characters), email, and phone number are required.');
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

  const isFreeInternship =
    resolvedType === 'internship' && (Boolean(item.isFree) || Number(amount) === 0);

  const now = new Date();
  let freeOfferFields = {};
  if (isFreeInternship) {
    const year = now.getFullYear();
    let seq = 1;
    try {
      const existingCount = await Enrollment.countDocuments({
        offerRefId: new RegExp(`^NX/OFR/${year}/`),
      });
      seq = existingCount + 1;
    } catch {
      seq = Math.floor(1000 + Math.random() * 9000);
    }
    const offerRefId = `NX/OFR/${year}/${String(seq).padStart(4, '0')}`;
    const dates = computeOfferDates({
      verifiedAt: now,
      issuedAt: now,
      durationWeeks: item.durationWeeks,
      durationText: item.duration,
    });
    freeOfferFields = {
      amount: 0,
      paymentMethod: 'free',
      paymentStatus: 'verified',
      verifiedAt: now,
      verifiedBy: null,
      status: 'enrolled',
      offerRefId,
      offerStartDate: dates.startDateObj,
      offerEndDate: dates.endDateObj,
      offerIssueDate: dates.issueDateObj,
      offerLetterIssuedAt: now,
    };
  }

  let enrollment;
  try {
    enrollment = await Enrollment.create({
      fullName: resolvedFullName,
      certificateName: resolvedFullName,
      email: resolvedEmail,
      phone: String(phone).trim(),
      portfolioUrl: String(portfolioUrl || '').trim(),
      itemType: resolvedType,
      internship: internshipRef,
      product: productRef,
      itemTitle: item.title,
      amount,
      // Force pending for paid items; free internships auto-verify immediately
      paymentStatus: 'pending',
      verifiedAt: null,
      verifiedBy: null,
      user: user ? user._id : null,
      status: 'pending',
      certificateStatus: 'locked',
      ...freeOfferFields,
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

  if (isFreeInternship) {
    if (!enrollment.offerLetterSentAt) {
      try {
        const dates = computeOfferDates({
          verifiedAt: enrollment.verifiedAt || now,
          issuedAt: enrollment.offerIssueDate || now,
          issueDate: enrollment.offerIssueDate || now,
          startDate: enrollment.offerStartDate || now,
          endDate: enrollment.offerEndDate,
          durationWeeks: item.durationWeeks,
          durationText: item.duration,
        });
        const offerPdfBuffer = await generateOfferLetterPdf({
          studentName: enrollment.fullName,
          internshipTitle: item.title,
          offerRefId: enrollment.offerRefId,
          issueDate: dates.issueDate,
          startDate: dates.startDate,
          endDate: dates.endDate,
          duration: dates.duration,
        });
        enrollment.offerLetterSentAt = new Date();
        if (typeof enrollment.save === 'function') {
          await enrollment.save();
        }
        sendOfferLetterEmail({
          to: enrollment.email,
          studentName: enrollment.fullName,
          internshipTitle: item.title,
          offerRefId: enrollment.offerRefId,
          pdfBuffer: offerPdfBuffer,
        }).catch(() => {});
      } catch {
        // Never fail enrollment if PDF/email fails
      }
    }
  } else {
    sendPaymentSubmittedConfirmation({
      to: enrollment.email,
      fullName: enrollment.fullName,
      itemTitle: enrollment.itemTitle,
      amount: enrollment.amount,
      utrNumber: enrollment.utrNumber,
      enrollmentId: enrollment._id.toString(),
    }).catch(() => {});
  }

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


export const streamEnrollmentOfferLetterPdf = async (enrollmentId, user, res) => {
  const enrollment = await Enrollment.findById(enrollmentId)
    .populate('internship', 'title domain duration durationWeeks')
    .populate('user', 'name email');

  if (!enrollment || enrollment.itemType !== 'internship') {
    throw createHttpError(404, 'Internship enrollment not found.');
  }

  const isStaff =
    user?.role === 'admin' ||
    (user?.role === 'employee' &&
      Array.isArray(user.permissions) &&
      (user.permissions.includes('review_tasks') ||
        user.permissions.includes('manage_certificates')));

  const isOwner = Boolean(
    user?._id && enrollment.user && enrollment.user._id.toString() === user._id.toString(),
  );

  if (!isOwner && !isStaff) {
    throw createHttpError(403, 'You are not authorized to download this offer letter.');
  }

  if (!isStaff && enrollment.paymentStatus !== 'verified') {
    throw createHttpError(403, 'Offer letter is locked until your payment is verified.');
  }

  const verificationDate = enrollment.verifiedAt || enrollment.offerLetterIssuedAt || enrollment.createdAt;
  const dates = computeOfferDates({
    verifiedAt: verificationDate,
    issuedAt: enrollment.offerLetterIssuedAt || verificationDate,
    issueDate: enrollment.offerIssueDate || verificationDate,
    startDate: enrollment.offerStartDate,
    endDate: enrollment.offerEndDate,
    durationWeeks: enrollment.internship?.durationWeeks,
    durationText: enrollment.internship?.duration,
  });

  if (!enrollment.offerRefId || !enrollment.offerStartDate || !enrollment.offerEndDate || !enrollment.offerIssueDate) {
    if (!enrollment.offerRefId) {
      const year = new Date().getFullYear();
      const count = await Enrollment.countDocuments({
        offerRefId: new RegExp(`^NX/OFR/${year}/`),
      });
      enrollment.offerRefId = `NX/OFR/${year}/${String(count + 1).padStart(4, '0')}`;
    }
    if (!enrollment.offerLetterIssuedAt) enrollment.offerLetterIssuedAt = dates.issueDateObj;
    if (!enrollment.offerIssueDate) enrollment.offerIssueDate = dates.issueDateObj;
    if (!enrollment.offerStartDate) enrollment.offerStartDate = dates.startDateObj;
    if (!enrollment.offerEndDate) enrollment.offerEndDate = dates.endDateObj;
    if (typeof enrollment.save === 'function') {
      await enrollment.save();
    }
  }

  const studentName = enrollment.certificateName || enrollment.fullName || enrollment.user?.name;
  const internshipTitle = enrollment.internship?.title || enrollment.itemTitle;

  const pdfBuffer = await generateOfferLetterPdf({
    studentName,
    internshipTitle,
    offerRefId: enrollment.offerRefId,
    issueDate: dates.issueDate,
    startDate: dates.startDate,
    endDate: dates.endDate,
    duration: dates.duration,
  });

  const safeRef = String(enrollment.offerRefId).replace(/[^a-zA-Z0-9_-]+/g, '-');
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="Nexa-Offer-Letter-${safeRef}.pdf"`,
  );
  return res.status(200).send(pdfBuffer);
};

export const streamEnrollmentCertificatePdf = async (enrollmentId, user, res) => {
  const enrollment = await Enrollment.findById(enrollmentId)
    .populate('internship', 'title domain duration durationWeeks')
    .populate('user', 'name email');

  if (!enrollment) {
    throw createHttpError(404, 'Enrollment not found.');
  }

  const isStaff = user?.role === 'admin' || user?.role === 'employee';
  const isOwner = Boolean(
    user?.email && enrollment.email.toLowerCase() === user.email.toLowerCase(),
  ) || Boolean(
    user?._id && enrollment.user && enrollment.user._id.toString() === user._id.toString(),
  );

  if (!isOwner && !isStaff) {
    throw createHttpError(403, 'You are not authorized to download this certificate.');
  }

  if (!isStaff && enrollment.certificateStatus !== 'issued') {
    throw createHttpError(403, 'Certificate is locked until your final submission is approved.');
  }

  const { default: Certificate } = await import('../certificates/certificate.model.js');
  const certificate = await Certificate.findOne({
    enrollmentId: enrollment._id,
    status: 'valid',
  });

  if (!certificate) {
    throw createHttpError(404, 'No valid certificate found for this enrollment yet.');
  }

  const { computeOfferDates: computeDates, generateCertificatePdf } = await import('../../../utils/generateCertificate.js');
  const verificationDate = enrollment.verifiedAt || enrollment.offerLetterIssuedAt || enrollment.createdAt;
  const dates = computeDates({
    verifiedAt: verificationDate,
    issuedAt: certificate.issueDate || verificationDate,
    issueDate: certificate.issueDate || verificationDate,
    startDate: enrollment.offerStartDate,
    endDate: enrollment.offerEndDate,
    durationWeeks: enrollment.internship?.durationWeeks,
    durationText: enrollment.internship?.duration,
  });

  const pdfBuffer = await generateCertificatePdf({
    studentName:
      enrollment.certificateName ||
      enrollment.fullName ||
      certificate.studentName ||
      enrollment.user?.name,
    internshipTitle: certificate.programTitle || enrollment.internship?.title || enrollment.itemTitle,
    certificateId: certificate.certId,
    issueDate: dates.issueDate,
    startDate: dates.startDate,
    endDate: dates.endDate,
    duration: dates.duration,
  });

  const safeCert = String(certificate.certId).replace(/[^a-zA-Z0-9_-]+/g, '-');
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="Nexa-Certificate-${safeCert}.pdf"`,
  );
  return res.status(200).send(pdfBuffer);
};
