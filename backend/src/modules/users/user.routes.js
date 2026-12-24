import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware.js';
import {
  exportData,
  getProfile,
  patchPreferences,
  patchProfile,
  postAccountRequest,
  postConfirmEmailChange,
  postConfirmPhoneChange,
  postRequestEmailChange,
  postRequestPhoneChange,
} from './user.controller.js';

const router = Router();

router.use(authenticate);

router.get('/profile', getProfile);
router.put('/profile', patchProfile);
router.patch('/profile', patchProfile);
router.patch('/preferences', patchPreferences);

router.post('/request-email-change', postRequestEmailChange);
router.post('/confirm-email-change', postConfirmEmailChange);
router.post('/request-phone-change', postRequestPhoneChange);
router.post('/confirm-phone-change', postConfirmPhoneChange);

router.get('/export-data', exportData);
router.post('/account-request', postAccountRequest);

export default router;
