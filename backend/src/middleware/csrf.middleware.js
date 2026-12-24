import crypto from 'crypto';
import { env } from '../config/env.js';

export const SESSION_COOKIE_NAME = 'nexats_session';
export const CSRF_COOKIE_NAME = 'nexats_csrf';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

const baseCookieOptions = () => ({
  sameSite: env.nodeEnv === 'production' ? 'none' : 'lax',
  secure: env.nodeEnv === 'production',
  path: '/',
});

export const generateCsrfToken = () => crypto.randomBytes(24).toString('hex');

export const setAuthCookies = (res, jwtToken) => {
  const csrfToken = generateCsrfToken();

  res.cookie(SESSION_COOKIE_NAME, jwtToken, {
    ...baseCookieOptions(),
    httpOnly: true,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  // Readable by frontend JS for double-submit CSRF header
  res.cookie(CSRF_COOKIE_NAME, csrfToken, {
    ...baseCookieOptions(),
    httpOnly: false,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  return csrfToken;
};

export const clearAuthCookies = (res) => {
  res.clearCookie(SESSION_COOKIE_NAME, { ...baseCookieOptions(), httpOnly: true });
  res.clearCookie(CSRF_COOKIE_NAME, { ...baseCookieOptions(), httpOnly: false });
};

const safeEqual = (a, b) => {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

// Enforces double-submit CSRF check only when authentication uses cookies (Bearer tokens are immune to CSRF)
export const csrfProtection = (req, res, next) => {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  const hasSessionCookie = Boolean(req.cookies?.[SESSION_COOKIE_NAME]);
  const hasBearerHeader = (req.headers.authorization || '').startsWith('Bearer ');
  if (!hasSessionCookie || hasBearerHeader) {
    return next();
  }

  // Allow webhook paths (secured by HMAC signature) and public auth entry points
  if (
    req.path.startsWith('/api/commerce/webhooks/') ||
    req.path === '/api/auth/login' ||
    req.path === '/api/auth/register' ||
    req.path === '/api/auth/forgot-password' ||
    req.path === '/api/auth/reset-password' ||
    req.path === '/api/auth/verify-email'
  ) {
    return next();
  }

  const csrfCookie = req.cookies?.[CSRF_COOKIE_NAME];
  const csrfHeader = req.headers['x-csrf-token'];
  if (!safeEqual(csrfCookie, csrfHeader)) {
    return res.status(403).json({
      status: 'error',
      message: 'CSRF token missing or invalid.',
    });
  }

  return next();
};
