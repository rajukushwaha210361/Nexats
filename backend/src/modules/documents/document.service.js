import PDFDocument from 'pdfkit';
import { BRAND_NAME, BRAND_SHORT_NAME, SUPPORT_EMAIL } from '../../constants/brand.js';
import Enrollment from '../enrollments/enrollment.model.js';

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const formatDate = (value) => {
  const date = value ? new Date(value) : new Date();
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
};

const findAccessibleEnrollment = async (enrollmentId, user) => {
  const enrollment = await Enrollment.findById(enrollmentId)
    .populate('internship', 'title domain duration');

  if (!enrollment || enrollment.itemType !== 'internship') {
    throw createHttpError(404, 'Internship enrollment not found.');
  }

  const isOwner =
    (enrollment.user && enrollment.user.toString() === user._id.toString()) ||
    enrollment.email?.toLowerCase() === user.email?.toLowerCase();
  const isStaff =
    user.role === 'admin' ||
    (user.role === 'employee' &&
      Array.isArray(user.permissions) &&
      (user.permissions.includes('review_tasks') ||
        user.permissions.includes('manage_certificates')));

  if (!isOwner && !isStaff) {
    throw createHttpError(403, 'You do not have access to documents for this enrollment.');
  }

  return enrollment;
};

export const listMyDocuments = async (user) => {
  const enrollments = await Enrollment.find({
    $or: [{ user: user._id }, { email: user.email }],
    itemType: 'internship',
    status: { $ne: 'cancelled' },
  })
    .populate('internship', 'title domain duration')
    .sort({ createdAt: -1 });

  return enrollments.map((enr) => ({
    enrollmentId: enr._id,
    programTitle: enr.itemTitle,
    domain: enr.internship?.domain || 'General',
    duration: enr.internship?.duration || '—',
    studentName: enr.fullName,
    enrolledAt: enr.createdAt,
    enrollmentStatus: enr.status,
    paymentStatus: enr.paymentStatus,
    offerLetterAvailable: true,
  }));
};

export const streamOfferLetterPdf = async (enrollmentId, user, res) => {
  const enrollment = await findAccessibleEnrollment(enrollmentId, user);
  const { computeOfferDates, generateOfferLetterPdf } = await import('../../../utils/generateOfferLetter.js');
  const safeFileName = `${BRAND_SHORT_NAME}-Offer-Letter-${enrollment._id.toString().slice(-6)}.pdf`;

  const verificationDate = enrollment.verifiedAt || enrollment.offerLetterIssuedAt || enrollment.createdAt;
  const dates = computeOfferDates({
    verifiedAt: verificationDate,
    issuedAt: enrollment.offerLetterIssuedAt || verificationDate,
    issueDate: enrollment.offerIssueDate || verificationDate,
    startDate: enrollment.offerStartDate,
    endDate: enrollment.offerEndDate,
    durationWeeks: enrollment.internship?.durationWeeks ?? enrollment.internshipId?.durationWeeks,
    durationText: enrollment.internship?.duration ?? enrollment.internshipId?.duration,
  });

  const pdfBuffer = await generateOfferLetterPdf({
    studentName: enrollment.certificateName || enrollment.fullName || enrollment.studentId?.name || 'Student',
    internshipTitle: enrollment.itemTitle || enrollment.internshipId?.title || 'Virtual Internship',
    offerRefId: enrollment.offerRefId || `NX/OFR/${new Date().getFullYear()}/${enrollment._id.toString().slice(-4).toUpperCase()}`,
    issueDate: dates.issueDate,
    startDate: dates.startDate,
    endDate: dates.endDate,
    duration: dates.duration,
  });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}"`);
  res.send(pdfBuffer);
};
