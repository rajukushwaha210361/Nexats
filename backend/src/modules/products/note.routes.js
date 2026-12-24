import { Router } from 'express';
import { authenticate, optionalAuthenticate } from '../../middleware/auth.middleware.js';
import { studentOnlyAction } from '../../middleware/role.middleware.js';
import { validateObjectIdParam } from '../../middleware/validate.middleware.js';
import { accessNote, getNotes, postNotePurchase } from './product.controller.js';

const router = Router();

router.get('/', optionalAuthenticate, getNotes);
router.get('/:id/access', optionalAuthenticate, validateObjectIdParam('id'), accessNote);
router.post(
  '/:id/purchase',
  authenticate,
  studentOnlyAction,
  validateObjectIdParam('id'),
  postNotePurchase,
);

export default router;
