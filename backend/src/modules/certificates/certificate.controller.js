import { logAudit } from '../../services/audit.service.js';
import { issueCertificate, verifyCertificateById } from './certificate.service.js';

export const verify = async (req, res, next) => {
  try {
    const certificate = await verifyCertificateById(req.params.certId);
    return res.status(200).json({ certificate });
  } catch (error) {
    return next(error);
  }
};

export const issue = async (req, res, next) => {
  try {
    const result = await issueCertificate(req.body || {}, req.user);
    logAudit({
      req,
      action: 'certificate.issued',
      targetEntity: 'Certificate',
      targetId: result.certificate.certId,
      metadata: {
        studentName: result.certificate.studentName,
        programTitle: result.certificate.programTitle,
      },
    });
    return res.status(201).json(result);
  } catch (error) {
    return next(error);
  }
};
