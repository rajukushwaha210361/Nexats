import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware.js';
import { authRateLimiter } from '../../middleware/rateLimit.middleware.js';
import { validateLogin, validateRegister } from '../../middleware/validate.middleware.js';
import {
  forgotId,
  forgotPassword,
  getCaptcha,
  getCsrf,
  getLoginActivity,
  googleAuth,
  login,
  logout,
  me,
  register,
  requestOtp,
  resendVerification,
  resetPassword,
  resetWithOtp,
  updateMyPassword,
  verifyEmail,
  verifyOtp,
} from './auth.controller.js';

const router = Router();

router.get('/csrf', getCsrf);
router.get('/captcha', getCaptcha);
router.post('/google', authRateLimiter, googleAuth);
router.post('/register', authRateLimiter, validateRegister, register);
router.post('/login', authRateLimiter, validateLogin, login);
router.post('/logout', logout);
router.post('/verify-email', authRateLimiter, verifyEmail);
router.post('/forgot-password', authRateLimiter, forgotPassword);
router.post('/forgot-id', authRateLimiter, forgotId);
router.post('/reset-password', authRateLimiter, resetPassword);
router.post('/recovery/request-otp', authRateLimiter, requestOtp);
router.post('/recovery/verify-otp', authRateLimiter, verifyOtp);
router.post('/recovery/reset-password', authRateLimiter, resetWithOtp);

router.get('/me', authenticate, me);
router.post('/change-password', authenticate, updateMyPassword);
router.post('/resend-verification', authenticate, resendVerification);
router.get('/login-activity', authenticate, getLoginActivity);

export default router;
