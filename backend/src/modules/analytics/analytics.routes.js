import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware.js';
import { adminOnly } from '../../middleware/role.middleware.js';
import { validateObjectIdParam } from '../../middleware/validate.middleware.js';
import { addExpense, exportReport, removeExpense, summary } from './analytics.controller.js';

const router = Router();
router.use(authenticate, adminOnly);

router.get('/summary', summary);
router.post('/expenses', addExpense);
router.delete('/expenses/:id', validateObjectIdParam('id'), removeExpense);
router.get('/export', exportReport);

export default router;
