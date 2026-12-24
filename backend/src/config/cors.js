import cors from 'cors';
import { env } from './env.js';

const LAN_5173_REGEX =
  /^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}):5173$/;

const isAllowedOrigin = (origin) => {
  const normalized = String(origin || '').trim().replace(/\/+$/, '');
  if (env.corsOrigins.includes('*') || env.corsOrigins.includes(normalized)) {
    return true;
  }
  if (env.nodeEnv !== 'production' && LAN_5173_REGEX.test(normalized)) {
    return true;
  }
  return false;
};

export const corsOptions = {
  origin: (origin, callback) => {
    // Allow requests without an Origin header (e.g., curl, Postman, Vite proxy)
    if (!origin) {
      return callback(null, true);
    }

    if (isAllowedOrigin(origin)) {
      return callback(null, true);
    }

    const error = new Error(`CORS blocked for origin: ${origin}`);
    error.statusCode = 403;
    return callback(error);
  },
  credentials: true,
};

export const corsMiddleware = cors(corsOptions);
