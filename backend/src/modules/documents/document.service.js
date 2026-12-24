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
  const safeFileName = `${BRAND_SHORT_NAME}-Offer-Letter-${enrollment._id.toString().slice(-6)}.pdf`;

  const doc = new PDFDocument({ margin: 60, size: 'A4' });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}"`);
  doc.pipe(res);

  // Header bar
  doc.rect(0, 0, doc.page.width, 90).fill('#4f46e5');
  doc.fillColor('#ffffff').fontSize(24).font('Helvetica-Bold').text(BRAND_NAME, 60, 28);
  doc
    .fontSize(10)
    .font('Helvetica')
    .text('Virtual Internships • Learning Resources • Verifiable Credentials', 60, 56);

  doc.fillColor('#0f172a').moveDown(4);
  doc.fontSize(18).font('Helvetica-Bold').text('INTERNSHIP OFFER LETTER', { align: 'center' });
  doc.moveDown(0.5);
  doc
    .fontSize(10)
    .font('Helvetica')
    .fillColor('#64748b')
    .text(`Reference ID: ${enrollment._id}`, { align: 'center' });
  doc.moveDown(2);

  doc.fillColor('#0f172a').fontSize(11).font('Helvetica');
  doc.text(`Date: ${formatDate(enrollment.createdAt)}`);
  doc.moveDown();
  doc.text(`Dear `).font('Helvetica-Bold').text(enrollment.fullName, { continued: true }).font('Helvetica').text(',');
  doc.moveDown();

  const program = enrollment.itemTitle;
  const domain = enrollment.internship?.domain || 'Technology';
  const duration = enrollment.internship?.duration || 'the specified duration';

  doc.text(
    `We are pleased to offer you a position as a Virtual Intern in the "${program}" (${domain} domain) at ${BRAND_NAME} for a duration of ${duration}.`,
    { align: 'justify', lineGap: 4 },
  );
  doc.moveDown();
  doc.text(
    `During this internship, you will complete weekly project-based assignments, collaborate through mentor reviews, and submit your work via GitHub or live project links. Upon successful approval of all required tasks and verification of enrollment, you will receive an officially issued ${BRAND_NAME} completion certificate with a unique QR verification ID.`,
    { align: 'justify', lineGap: 4 },
  );
  doc.moveDown();

  doc.font('Helvetica-Bold').text('Enrollment Summary');
  doc.moveDown(0.4);
  doc.font('Helvetica').fontSize(10.5);
  doc.text(`• Intern Name: ${enrollment.fullName}`);
  doc.text(`• Track / Program: ${program}`);
  doc.text(`• Domain: ${domain}`);
  doc.text(`• Duration: ${duration}`);
  doc.text(`• Program Status: ${enrollment.status.toUpperCase()}`);
  doc.moveDown(2);

  doc.fontSize(11).text(`We wish you a productive and rewarding learning journey with ${BRAND_NAME}.`);
  doc.moveDown(3);
  doc.font('Helvetica-Bold').text('Authorized Signatory');
  doc.font('Helvetica').text(`${BRAND_NAME} Internship Program Team`);
  doc.fontSize(9).fillColor('#64748b').text(SUPPORT_EMAIL);

  doc.end();
};
