import { Router } from 'express';
import { authenticate, optionalAuthenticate } from '../../middleware/auth.middleware.js';
import { adminOnly, requirePermission } from '../../middleware/role.middleware.js';
import { validateObjectIdParam } from '../../middleware/validate.middleware.js';
import {
  create,
  createCat,
  getAll,
  getCategories,
  getOne,
  remove,
  removeCat,
  update,
  updateCat,
} from './internship.controller.js';

const router = Router();
const canManageInternships = requirePermission('manage_internships');

// Categories (must be declared before /:id)
router.get('/categories', optionalAuthenticate, getCategories);
router.post('/categories', authenticate, canManageInternships, createCat);
router.put('/categories/:id', authenticate, canManageInternships, validateObjectIdParam('id'), updateCat);
router.patch('/categories/:id', authenticate, canManageInternships, validateObjectIdParam('id'), updateCat);
router.delete('/categories/:id', authenticate, canManageInternships, validateObjectIdParam('id'), removeCat);

// Internships
router.get('/', optionalAuthenticate, getAll);
router.get('/:id', optionalAuthenticate, validateObjectIdParam('id'), getOne);

router.post('/', authenticate, canManageInternships, create);
router.put('/:id', authenticate, canManageInternships, validateObjectIdParam('id'), update);
router.patch('/:id', authenticate, canManageInternships, validateObjectIdParam('id'), update);
router.delete('/:id', authenticate, adminOnly, validateObjectIdParam('id'), remove);

export default router;
