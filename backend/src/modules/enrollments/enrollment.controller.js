import {
  createEnrollment,
  listAllEnrollments,
  listMyEnrollments,
  streamEnrollmentCertificatePdf,
  streamEnrollmentOfferLetterPdf,
  submitEnrollmentPayment,
  updateEnrollmentStatus,
} from './enrollment.service.js';

export const create = async (req, res, next) => {
  try {
    const enrollment = await createEnrollment(req.body || {}, req.user || null);
    return res.status(201).json({ enrollment });
  } catch (error) {
    return next(error);
  }
};

export const submitPayment = async (req, res, next) => {
  try {
    const enrollment = await submitEnrollmentPayment(
      req.params.id,
      req.body || {},
      req.user || null,
    );
    return res.status(200).json({ enrollment });
  } catch (error) {
    return next(error);
  }
};

export const getMine = async (req, res, next) => {
  try {
    const enrollments = await listMyEnrollments(req.user);
    return res.status(200).json({ enrollments });
  } catch (error) {
    return next(error);
  }
};

export const getAll = async (req, res, next) => {
  try {
    const enrollments = await listAllEnrollments({
      status: req.query.status?.trim() || undefined,
      itemType: req.query.itemType?.trim() || undefined,
    });
    return res.status(200).json({ enrollments });
  } catch (error) {
    return next(error);
  }
};

export const updateStatus = async (req, res, next) => {
  try {
    const enrollment = await updateEnrollmentStatus(req.params.id, req.body?.status);
    return res.status(200).json({ enrollment });
  } catch (error) {
    return next(error);
  }
};

export const downloadOfferLetter = async (req, res, next) => {
  try {
    await streamEnrollmentOfferLetterPdf(req.params.id, req.user, res);
  } catch (error) {
    next(error);
  }
};

export const downloadCertificate = async (req, res, next) => {
  try {
    await streamEnrollmentCertificatePdf(req.params.id, req.user, res);
  } catch (error) {
    next(error);
  }
};
