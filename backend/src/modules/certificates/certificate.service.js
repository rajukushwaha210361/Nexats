import QRCode from 'qrcode';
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

export const generateNextCertId = async (year = new Date().getFullYear()) => {
  const prefix = `${CERTIFICATE_PREFIX}${year}-`;
  const latest = await Certificate.findOne({
    certId: { $regex: `^${prefix}\\d+$` },
  })
    .sort({ certId: -1 })
    .select('certId')
    .lean();

  let nextSeq = 1;
  if (latest?.certId) {
    const suffix = latest.certId.slice(prefix.length);
    const parsed = Number.parseInt(suffix, 10);
    if (!Number.isNaN(parsed) && parsed >= 1) {
      nextSeq = parsed + 1;
    }
  }

  return `${prefix}${String(nextSeq).padStart(4, '0')}`;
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

  if (enrollmentId) {
    const enrollment = await Enrollment.findById(enrollmentId)
      .populate('internship', 'domain')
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
    resolvedStudentName = resolvedStudentName || enrollment.user?.name || enrollment.fullName;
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

  const year = parsedIssueDate.getFullYear();

  // Retry on rare certId duplicate collisions under concurrent issuance
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const certId = await generateNextCertId(year);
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

      if (resolvedEnrollmentId) {
        await Enrollment.findByIdAndUpdate(resolvedEnrollmentId, {
          certificateStatus: 'issued',
          status: 'completed',
          serviceDelivered: true,
          deliveryStatus: 'delivered',
          deliveredAt: new Date(),
        });
      }

      if (recipientEmail) {
        sendCertificateIssued({
          to: recipientEmail,
          fullName: certificate.studentName,
          programTitle: certificate.programTitle,
          domain: certificate.domain,
          certId: certificate.certId,
          verifyUrl,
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

  if (certificate.enrollmentId) {
    const linkedEnrollment = await Enrollment.findById(certificate.enrollmentId)
      .select('certificateStatus')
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
    verifyUrl: buildVerifyUrl(certificate.certId),
  };
};
