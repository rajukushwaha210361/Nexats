import {
  clearAuthCookies,
  CSRF_COOKIE_NAME,
  generateCsrfToken,
  setAuthCookies,
} from '../../middleware/csrf.middleware.js';
import { generateCaptchaChallenge } from '../../services/captcha.service.js';
import { logAudit } from '../../services/audit.service.js';
import {
  changePassword,
  issueEmailVerification,
  loginUser,
  loginWithGoogle,
  registerUser,
  requestPasswordReset,
  requestRecoveryOtp,
  requestUserIdRecovery,
  resetPasswordWithOtpToken,
  resetPasswordWithToken,
  sanitizeUser,
  verifyEmailToken,
  verifyRecoveryOtp,
} from './auth.service.js';

export const getCsrf = (req, res) => {
  let token = req.cookies?.[CSRF_COOKIE_NAME];
  if (!token) {
    token = generateCsrfToken();
    res.cookie(CSRF_COOKIE_NAME, token, {
      httpOnly: false,
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
    });
  }
  return res.status(200).json({ csrfToken: token });
};

export const register = async (req, res, next) => {
  try {
    const result = await registerUser(req.body || {}, {
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });
    return res.status(201).json(result);
  } catch (error) {
    return next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const result = await loginUser(req.body || {}, {
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });
    const csrfToken = setAuthCookies(res, result.token);
    logAudit({
      req,
      actor: { _id: result.user.id, name: result.user.name, email: result.user.email, role: result.user.role },
      action: 'auth.login_success',
      targetEntity: 'User',
      targetId: result.user.id,
    });
    return res.status(200).json({ ...result, csrfToken });
  } catch (error) {
    if (error.statusCode === 401) {
      logAudit({
        req,
        action: 'auth.login_failed',
        targetEntity: 'User',
        metadata: { email: req.body?.email || '' },
      });
    }
    return next(error);
  }
};

export const logout = (_req, res) => {
  clearAuthCookies(res);
  return res.status(200).json({ status: 'ok', message: 'Signed out.' });
};

export const me = async (req, res) => {
  return res.status(200).json({ user: sanitizeUser(req.user) });
};

export const verifyEmail = async (req, res, next) => {
  try {
    const user = await verifyEmailToken(req.body?.token);
    return res.status(200).json({ user, message: 'Email verified successfully.' });
  } catch (error) {
    return next(error);
  }
};

export const resendVerification = async (req, res, next) => {
  try {
    const info = await issueEmailVerification(req.user);
    return res.status(200).json({ message: 'Verification email sent.', ...info });
  } catch (error) {
    return next(error);
  }
};

export const forgotPassword = async (req, res, next) => {
  try {
    const result = await requestPasswordReset(req.body?.email || req.body?.userId);
    return res.status(200).json(result);
  } catch (error) {
    return next(error);
  }
};

export const forgotId = async (req, res, next) => {
  try {
    const result = await requestUserIdRecovery(req.body || {});
    return res.status(200).json(result);
  } catch (error) {
    return next(error);
  }
};

export const resetPassword = async (req, res, next) => {
  try {
    const user = await resetPasswordWithToken(req.body || {});
    return res.status(200).json({ user, message: 'Password reset successfully.' });
  } catch (error) {
    return next(error);
  }
};

export const getLoginActivity = (req, res) => {
  return res.status(200).json({ loginHistory: req.user.loginHistory || [] });
};

export const updateMyPassword = async (req, res, next) => {
  try {
    const result = await changePassword(req.user, req.body || {});
    return res.status(200).json(result);
  } catch (error) {
    return next(error);
  }
};

export const getCaptcha = (_req, res) => {
  return res.status(200).json(generateCaptchaChallenge());
};

export const googleAuth = async (req, res, next) => {
  try {
    const result = await loginWithGoogle(req.body?.idToken, {
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });
    const csrfToken = setAuthCookies(res, result.token);
    return res.status(200).json({ ...result, csrfToken });
  } catch (error) {
    return next(error);
  }
};

export const requestOtp = async (req, res, next) => {
  try {
    const result = await requestRecoveryOtp(req.body || {});
    return res.status(200).json(result);
  } catch (error) {
    return next(error);
  }
};

export const verifyOtp = async (req, res, next) => {
  try {
    const result = await verifyRecoveryOtp(req.body || {});
    return res.status(200).json(result);
  } catch (error) {
    return next(error);
  }
};

export const resetWithOtp = async (req, res, next) => {
  try {
    const result = await resetPasswordWithOtpToken(req.body || {});
    return res.status(200).json(result);
  } catch (error) {
    return next(error);
  }
};
