import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware.js';
import { requirePermission } from '../../middleware/role.middleware.js';
import { validateObjectIdParam } from '../../middleware/validate.middleware.js';
import { changeStatus, create, getAll, getMine, getOne, reply } from './ticket.controller.js';

const router = Router();
const ticketManager = requirePermission('manage_tickets');

router.use(authenticate);

router.post('/', create);
router.get('/my', getMine);
router.get('/', ticketManager, getAll);
router.get('/:id', validateObjectIdParam('id'), getOne);
router.post('/:id/reply', validateObjectIdParam('id'), reply);
router.patch('/:id/status', ticketManager, validateObjectIdParam('id'), changeStatus);

export default router;
