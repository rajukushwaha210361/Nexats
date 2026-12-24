import { listMyDocuments, streamOfferLetterPdf } from './document.service.js';

export const getMyDocuments = async (req, res, next) => {
  try {
    const documents = await listMyDocuments(req.user);
    return res.status(200).json({ documents });
  } catch (error) {
    return next(error);
  }
};

export const downloadOfferLetter = async (req, res, next) => {
  try {
    await streamOfferLetterPdf(req.params.enrollmentId, req.user, res);
  } catch (error) {
    next(error);
  }
};
