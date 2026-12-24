import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware.js';
import { adminOnly, requirePermission } from '../../middleware/role.middleware.js';
import { validateObjectIdParam } from '../../middleware/validate.middleware.js';
import {
  approveFinal,
  create,
  getFinalSubmissionsQueue,
  getMySubmissions,
  getMyTasks,
  getProgramWeeklyTasks,
  getSubmissionsQueue,
  getTasks,
  remove,
  requestChangesFinal,
  review,
  saveProgramWeeklyTasks,
  submit,
  update,
} from './assignment.controller.js';

const router = Router();
const reviewerOnly = requirePermission('review_tasks');

router.use(authenticate);

// Tasks CRUD
router.get('/tasks', getTasks);
router.post('/tasks', reviewerOnly, create);
router.put('/tasks/:id', reviewerOnly, validateObjectIdParam('id'), update);
router.patch('/tasks/:id', reviewerOnly, validateObjectIdParam('id'), update);
router.delete('/tasks/:id', adminOnly, validateObjectIdParam('id'), remove);

// Student endpoints
router.get('/my-tasks', getMyTasks);
router.get('/my-submissions', getMySubmissions);
router.post('/tasks/:id/submit', validateObjectIdParam('id'), submit);

// Mentor / Admin Review Queue
router.get('/submissions', reviewerOnly, getSubmissionsQueue);
router.patch('/submissions/:id/review', reviewerOnly, validateObjectIdParam('id'), review);

// Dynamic Week-Based Manual Task Management
router.get('/programs/:programId/weekly-tasks', validateObjectIdParam('programId'), getProgramWeeklyTasks);
router.put('/programs/:programId/weekly-tasks', reviewerOnly, validateObjectIdParam('programId'), saveProgramWeeklyTasks);

// Final LinkedIn Proof Verification & Certificate Unlock
router.get('/final-submissions', reviewerOnly, getFinalSubmissionsQueue);
router.post('/final-submissions/:id/approve', reviewerOnly, validateObjectIdParam('id'), approveFinal);
router.post('/final-submissions/:id/request-changes', reviewerOnly, validateObjectIdParam('id'), requestChangesFinal);

export default router;
