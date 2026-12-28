import { Router } from 'express';
import { authenticate, optionalAuthenticate } from '../../middleware/auth.middleware.js';
import { adminOnly, studentOnlyAction } from '../../middleware/role.middleware.js';
import {
  checkHoneypot,
  validateEnrollment,
  validateObjectIdParam,
  validateSubmitPayment,
} from '../../middleware/validate.middleware.js';
import {
  create,
  downloadCertificate,
  downloadOfferLetter,
  getAll,
  getMine,
  submitPayment,
  updateStatus,
} from './enrollment.controller.js';

const router = Router();

router.post('/', optionalAuthenticate, studentOnlyAction, checkHoneypot, validateEnrollment, create);
router.post(
  '/:id/submit-payment',
  optionalAuthenticate,
  studentOnlyAction,
  validateObjectIdParam('id'),
  validateSubmitPayment,
  submitPayment,
);
router.get('/my', authenticate, getMine);
router.get('/:id/offer-letter', authenticate, validateObjectIdParam('id'), downloadOfferLetter);
router.get('/:id/certificate', authenticate, validateObjectIdParam('id'), downloadCertificate);

router.get('/', authenticate, adminOnly, getAll);
router.patch('/:id/status', authenticate, adminOnly, validateObjectIdParam('id'), updateStatus);

export default router;
