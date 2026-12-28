import dotenv from 'dotenv';
import { BRAND_NAME, BRAND_SHORT_NAME, SUPPORT_EMAIL } from '../constants/brand.js';

dotenv.config();

const parsePort = (value, fallback = 5000) => {
  if (value === undefined || value === '') {
    return fallback;
  }

  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed) || parsed <= 0 || parsed > 65535) {
    throw new Error(`Invalid PORT value: "${value}"`);
  }

  return parsed;
};

const parseCorsOrigins = (clientUrl, corsOrigin, frontendUrl) => {
  const combined = [
    clientUrl,
    corsOrigin,
    frontendUrl,
    'https://nexats.in',
    'https://www.nexats.in',
  ]
    .filter(Boolean)
    .join(',');
  const list = combined
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  if (!list.includes('http://localhost:5173')) {
    list.push('http://localhost:5173');
  }
  return Array.from(new Set(list));
};

const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:5173').trim();
const smtpHost = (process.env.EMAIL_HOST || process.env.SMTP_HOST || '').trim();
const smtpPort = parsePort(process.env.EMAIL_PORT || process.env.SMTP_PORT, smtpHost ? 465 : 587);
const smtpSecure =
  smtpPort === 465 ||
  process.env.EMAIL_SECURE === 'true' ||
  process.env.SMTP_SECURE === 'true';

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parsePort(process.env.PORT, 5000),
  mongoUri: process.env.MONGODB_URI || '',
  corsOrigins: parseCorsOrigins(process.env.CLIENT_URL, process.env.CORS_ORIGIN, frontendUrl),
  frontendUrl,
  jwtSecret: process.env.JWT_SECRET || '',
  captcha: {
    provider: (process.env.CAPTCHA_PROVIDER || 'local_math').trim().toLowerCase(),
    secretKey: (process.env.CAPTCHA_SECRET || '').trim(),
  },
  smtp: {
    host: smtpHost,
    port: smtpPort,
    secure: smtpSecure,
    user: (process.env.EMAIL_USER || process.env.SMTP_USER || '').trim(),
    pass: process.env.EMAIL_PASS || process.env.SMTP_PASS || '',
    from: (
      process.env.EMAIL_FROM ||
      process.env.SMTP_FROM ||
      `${BRAND_NAME} <${SUPPORT_EMAIL}>`
    ).trim(),
  },
  razorpay: {
    keyId: (process.env.RAZORPAY_KEY_ID || '').trim(),
    keySecret: (process.env.RAZORPAY_KEY_SECRET || '').trim(),
    webhookSecret: (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim(),
  },
  commerce: {
    taxRatePercent: Math.max(0, Number.parseFloat(process.env.TAX_RATE_PERCENT || '0') || 0),
    downloadSigningSecret: (
      process.env.DOWNLOAD_SIGNING_SECRET ||
      process.env.JWT_SECRET ||
      ''
    ).trim(),
    companyName: (process.env.COMPANY_NAME || BRAND_NAME).trim(),
    companyGstin: (process.env.COMPANY_GSTIN || '').trim(),
    companyAddress: (process.env.COMPANY_ADDRESS || 'India').trim(),
  },
};

export const assertEnv = (keys = ['MONGODB_URI', 'JWT_SECRET']) => {
  const missing = keys.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
};
