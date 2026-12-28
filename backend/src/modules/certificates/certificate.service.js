import QRCode from 'qrcode';
import {
  computeOfferDates,
  generateCertificateId,
  generateCertificatePdf,
} from '../../../utils/generateCertificate.js';
import { env } from '../../config/env.js';
import { CERTIFICATE_PREFIX } from '../../constants/brand.js';
import { sendCertificateIssued } from '../../services/email.service.js';
import { checkEnrollmentTaskEligibility } from '../assignments/assignment.service.js';
import Enrollment from '../enrollments/enrollment.model.js';
import Certificate from './certificate.model.js';

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const buildVerifyUrl = (certId) => {
  const baseUrl = (env.frontendUrl || 'http://localhost:5173').replace(/\/+$/, '');
  return `${baseUrl}/verify/${encodeURIComponent(certId)}`;
};

export const generateQrDataUrl = async (certId) => {
  const verifyUrl = buildVerifyUrl(certId);
  const qrCodeDataUrl = await QRCode.toDataURL(verifyUrl, {
    width: 240,
    margin: 1,
    color: {
      dark: '#0f172a',
      light: '#ffffff',
    },
  });
  return { qrCodeDataUrl, verifyUrl };
};

export const generateNextCertId = async (date = new Date(), attemptOffset = 0) => {
  const validDate = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
  const baseId = generateCertificateId(validDate);

  if (attemptOffset === 0) {
    const exists = await Certificate.exists({ certId: baseId });
    if (!exists) return baseId;
  }

  const ist = new Date(validDate.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const sec = String(ist.getSeconds()).padStart(2, '0');
  const withSec = `${baseId}${sec}`;
  if (attemptOffset === 0) {
    const secExists = await Certificate.exists({ certId: withSec });
    if (!secExists) return withSec;
  }

  for (let counter = Math.max(1, attemptOffset); counter <= 99; counter += 1) {
    const candidate = `${withSec}${String(counter).padStart(2, '0')}`;
    const exists = await Certificate.exists({ certId: candidate });
    if (!exists) return candidate;
  }

  return `${withSec}${Date.now().toString().slice(-4)}`;
};

export const issueCertificate = async (payload, adminUser = null) => {
  const {
    enrollmentId = null,
    studentName,
    domain,
    programTitle,
    issueDate,
    githubUrl,
  } = payload;

  let resolvedStudentName = studentName ? String(studentName).trim() : '';
  let resolvedDomain = domain ? String(domain).trim() : '';
  let resolvedProgramTitle = programTitle ? String(programTitle).trim() : '';
  let resolvedGithubUrl = githubUrl !== undefined ? String(githubUrl).trim() : '';
  let resolvedEnrollmentId = null;
  let recipientEmail = payload.email ? String(payload.email).trim().toLowerCase() : '';

  let enrollment = null;
  if (enrollmentId) {
    enrollment = await Enrollment.findById(enrollmentId)
      .populate('internship', 'domain duration durationWeeks title')
      .populate('user', 'name');
    if (!enrollment) {
      throw createHttpError(404, 'Enrollment not found.');
    }

    const existingCert = await Certificate.findOne({
      enrollmentId: enrollment._id,
      status: 'valid',
    });
    if (existingCert) {
      throw createHttpError(
        409,
        `A valid certificate (${existingCert.certId}) has already been issued for this enrollment.`,
      );
    }

    const skipTaskGate = payload.forceOverride === true && (adminUser?.role === 'admin' || adminUser?.role === 'employee');
    if (!skipTaskGate && enrollment.internship) {
      const eligibility = await checkEnrollmentTaskEligibility(enrollment);
      if (!eligibility.eligible) {
        throw createHttpError(
          400,
          `Cannot issue certificate yet: ${eligibility.approvedCount} of ${eligibility.requiredCount} required task(s) approved. Remaining: ${eligibility.pendingTasks.join(', ')}.`,
        );
      }
    }

    resolvedEnrollmentId = enrollment._id;
    resolvedStudentName =
      resolvedStudentName || enrollment.certificateName || enrollment.fullName || enrollment.user?.name;
    resolvedProgramTitle = resolvedProgramTitle || enrollment.itemTitle;
    resolvedDomain = resolvedDomain || enrollment.internship?.domain || 'General';
    recipientEmail = recipientEmail || enrollment.email || '';
    if (!resolvedGithubUrl && enrollment.portfolioUrl) {
      resolvedGithubUrl = enrollment.portfolioUrl;
    }
  }

  if (!resolvedStudentName || !resolvedDomain || !resolvedProgramTitle) {
    throw createHttpError(
      400,
      'studentName, domain, and programTitle are required (or provide a valid enrollmentId).',
    );
  }

  const parsedIssueDate = issueDate ? new Date(issueDate) : new Date();
  if (Number.isNaN(parsedIssueDate.getTime())) {
    throw createHttpError(400, 'Invalid issueDate value.');
  }

  // Retry on rare certId duplicate collisions under concurrent issuance
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const certId = await generateNextCertId(parsedIssueDate, attempt);
    const { qrCodeDataUrl, verifyUrl } = await generateQrDataUrl(certId);

    try {
      const certificate = await Certificate.create({
        certId,
        studentName: resolvedStudentName,
        domain: resolvedDomain,
        programTitle: resolvedProgramTitle,
        issueDate: parsedIssueDate,
        status: 'valid',
        githubUrl: resolvedGithubUrl,
        enrollmentId: resolvedEnrollmentId,
        qrCodeDataUrl,
        issuedBy: adminUser?._id || null,
      });

      let pdfBuffer = null;
      const lockedDates = computeOfferDates({
        verifiedAt: enrollment?.verifiedAt || parsedIssueDate,
        issuedAt: parsedIssueDate,
        issueDate: parsedIssueDate,
        startDate: enrollment?.offerStartDate || enrollment?.verifiedAt || parsedIssueDate,
        endDate: enrollment?.offerEndDate,
        durationWeeks: enrollment?.internship?.durationWeeks,
        durationText: enrollment?.internship?.duration,
      });

      try {
        pdfBuffer = await generateCertificatePdf({
          studentName: certificate.studentName,
          internshipTitle: certificate.programTitle,
          certificateId: certificate.certId,
          issueDate: lockedDates.issueDate,
          startDate: lockedDates.startDate,
          endDate: lockedDates.endDate,
          duration: lockedDates.duration,
        });
      } catch {
        pdfBuffer = null;
      }

      const shouldSendEmail = Boolean(recipientEmail && (!enrollment || !enrollment.certificateSentAt));

      if (resolvedEnrollmentId) {
        const updateDoc = {
          certificateStatus: 'issued',
          status: 'completed',
          serviceDelivered: true,
          deliveryStatus: 'delivered',
          deliveredAt: new Date(),
        };
        if (shouldSendEmail) {
          updateDoc.certificateSentAt = new Date();
        }
        await Enrollment.findByIdAndUpdate(resolvedEnrollmentId, updateDoc);
      }

      if (shouldSendEmail) {
        sendCertificateIssued({
          to: recipientEmail,
          fullName: certificate.studentName,
          programTitle: certificate.programTitle,
          domain: certificate.domain,
          certId: certificate.certId,
          verifyUrl,
          pdfBuffer,
        }).catch(() => {});
      }

      return { certificate, verifyUrl };
    } catch (error) {
      if (error.code === 11000 && error.keyPattern?.certId && attempt < 4) {
        continue;
      }
      throw error;
    }
  }

  throw createHttpError(500, 'Failed to generate a unique certificate ID. Please retry.');
};

export const verifyCertificateById = async (rawCertId) => {
  const certId = String(rawCertId || '').trim().toUpperCase();
  if (!certId) {
    throw createHttpError(400, 'Certificate ID is required.');
  }

  const certificate = await Certificate.findOne({ certId });
  if (!certificate) {
    throw createHttpError(404, `No certificate found with ID "${certId}".`);
  }

  let linkedEnrollment = null;
  if (certificate.enrollmentId) {
    linkedEnrollment = await Enrollment.findById(certificate.enrollmentId)
      .select('certificateStatus certificateName fullName')
      .lean();
    if (linkedEnrollment && linkedEnrollment.certificateStatus !== 'issued') {
      throw createHttpError(
        403,
        'Certificate is locked until final internship tasks are approved.',
      );
    }
  }

  const publicData = certificate.toPublicJSON();
  return {
    ...publicData,
    studentName:
      linkedEnrollment?.certificateName || linkedEnrollment?.fullName || publicData.studentName,
    verifyUrl: buildVerifyUrl(certificate.certId),
  };
};
