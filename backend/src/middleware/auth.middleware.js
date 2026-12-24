import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { findAccountByIdAndRole } from '../modules/users/userLookup.js';
import { SESSION_COOKIE_NAME } from './csrf.middleware.js';

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const extractToken = (req) => {
  const cookieToken = req.cookies?.[SESSION_COOKIE_NAME];
  if (cookieToken && typeof cookieToken === 'string') {
    return cookieToken.trim();
  }
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return '';
};

export const authenticate = async (req, _res, next) => {
  try {
    const token = extractToken(req);
    if (!token) {
      return next(createHttpError(401, 'Authentication required. Please sign in.'));
    }

    if (!env.jwtSecret) {
      return next(createHttpError(500, 'JWT_SECRET is not configured on the server.'));
    }

    let decoded;
    try {
      decoded = jwt.verify(token, env.jwtSecret);
    } catch {
      return next(createHttpError(401, 'Invalid or expired authentication token.'));
    }

    const found = await findAccountByIdAndRole(decoded.id, decoded.role);
    if (!found) {
      return next(createHttpError(401, 'User associated with this token no longer exists.'));
    }

    const { doc: user } = found;
    if (user.isActive === false) {
      return next(
        createHttpError(403, 'Your account has been deactivated. Please contact an administrator.'),
      );
    }

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
};

export const optionalAuthenticate = async (req, _res, next) => {
  try {
    const token = extractToken(req);
    if (!token || !env.jwtSecret) {
      return next();
    }

    try {
      const decoded = jwt.verify(token, env.jwtSecret);
      const found = await findAccountByIdAndRole(decoded.id, decoded.role);
      if (found?.doc && found.doc.isActive !== false) {
        req.user = found.doc;
      }
    } catch {
      // Ignore invalid token on public endpoints
    }

    return next();
  } catch (error) {
    return next(error);
  }
};
