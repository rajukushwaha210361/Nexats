import { Router } from 'express';
import { authenticate, optionalAuthenticate } from '../../middleware/auth.middleware.js';
import { adminOnly } from '../../middleware/role.middleware.js';
import { validateObjectIdParam } from '../../middleware/validate.middleware.js';
import { create, getAll, getOne, remove, update } from './product.controller.js';

const router = Router();

router.get('/', optionalAuthenticate, getAll);
router.get('/:id', optionalAuthenticate, validateObjectIdParam('id'), getOne);

router.post('/', authenticate, adminOnly, create);
router.put('/:id', authenticate, adminOnly, validateObjectIdParam('id'), update);
router.patch('/:id', authenticate, adminOnly, validateObjectIdParam('id'), update);
router.delete('/:id', authenticate, adminOnly, validateObjectIdParam('id'), remove);

export default router;
