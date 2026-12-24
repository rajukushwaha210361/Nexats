import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware.js';
import { validateObjectIdParam } from '../../middleware/validate.middleware.js';
import { downloadOfferLetter, getMyDocuments } from './document.controller.js';

const router = Router();

router.use(authenticate);

router.get('/my', getMyDocuments);
router.get(
  '/:enrollmentId/offer-letter',
  validateObjectIdParam('enrollmentId'),
  downloadOfferLetter,
);

export default router;
