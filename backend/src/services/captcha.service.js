import crypto from 'crypto';
import { env } from '../config/env.js';

const getSigningKey = () =>
  (env.jwtSecret || process.env.CAPTCHA_SECRET || 'nexa-local-captcha-secret').trim();

const hashAnswer = (answer) =>
  crypto.createHash('sha256').update(String(answer).trim().toLowerCase()).digest('hex');

const signPayload = (encodedPayload) =>
  crypto.createHmac('sha256', getSigningKey()).update(encodedPayload).digest('base64url');

/**
 * Generates an SVG math CAPTCHA + stateless HMAC-signed token (valid 5 minutes).
 * Can be swapped to reCAPTCHA / Turnstile by checking `env.captchaProvider`.
 */
export const generateCaptchaChallenge = () => {
  const a = crypto.randomInt(2, 19);
  const b = crypto.randomInt(1, 15);
  const usePlus = crypto.randomInt(0, 2) === 1 || a <= b;
  const question = usePlus ? `${a} + ${b} = ?` : `${a} - ${b} = ?`;
  const answer = usePlus ? String(a + b) : String(a - b);

  const payloadObj = {
    h: hashAnswer(answer),
    exp: Date.now() + 5 * 60 * 1000,
    n: crypto.randomBytes(6).toString('hex'),
  };

  const encoded = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = signPayload(encoded);
  const captchaToken = `${encoded}.${sig}`;

  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="160" height="48" viewBox="0 0 160 48" role="img" aria-label="Security math challenge">
  <rect width="160" height="48" rx="8" fill="#f1f5f9" />
  <path d="M10 ${crypto.randomInt(12, 36)} Q 80 ${crypto.randomInt(4, 42)}, 150 ${crypto.randomInt(12, 36)}" stroke="#cbd5e1" stroke-width="1.5" fill="none" />
  <path d="M12 ${crypto.randomInt(10, 38)} Q 80 ${crypto.randomInt(6, 40)}, 148 ${crypto.randomInt(10, 38)}" stroke="#c7d2fe" stroke-width="1.5" fill="none" />
  <text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="20" font-weight="700" fill="#1e293b" letter-spacing="2">${question}</text>
</svg>`.trim();

  return {
    provider: 'local_math',
    captchaToken,
    svgDataUrl: `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`,
    expiresInSeconds: 300,
  };
};

/**
 * Verifies local math CAPTCHA (or future Turnstile / reCAPTCHA provider).
 * Throws 400 Bad Request if missing, expired, or incorrect.
 */
export const verifyCaptchaChallenge = async ({ captchaToken, captchaAnswer, externalToken }) => {
  if (env.captcha?.provider === 'turnstile' && env.captcha?.secretKey) {
    if (!externalToken) {
      const err = new Error('CAPTCHA verification is required.');
      err.statusCode = 400;
      throw err;
    }
    const resp = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        secret: env.captcha.secretKey,
        response: String(externalToken),
      }),
    });
    const data = await resp.json();
    if (!data.success) {
      const err = new Error('CAPTCHA verification failed.');
      err.statusCode = 400;
      throw err;
    }
    return true;
  }

  if (!captchaToken || !captchaAnswer) {
    const err = new Error('Please complete the CAPTCHA challenge.');
    err.statusCode = 400;
    throw err;
  }

  const parts = String(captchaToken).split('.');
  if (parts.length !== 2) {
    const err = new Error('Invalid CAPTCHA token. Please refresh and try again.');
    err.statusCode = 400;
    throw err;
  }

  const [encoded, sig] = parts;
  const expectedSig = signPayload(encoded);
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    const err = new Error('Invalid CAPTCHA signature. Please refresh and try again.');
    err.statusCode = 400;
    throw err;
  }

  let decoded;
  try {
    decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
  } catch {
    const err = new Error('Malformed CAPTCHA token.');
    err.statusCode = 400;
    throw err;
  }

  if (!decoded.exp || Date.now() > decoded.exp) {
    const err = new Error('CAPTCHA expired. Please refresh and try again.');
    err.statusCode = 400;
    throw err;
  }

  const answerHash = hashAnswer(captchaAnswer);
  if (answerHash !== decoded.h) {
    const err = new Error('Incorrect CAPTCHA answer. Please try again.');
    err.statusCode = 400;
    throw err;
  }

  return true;
};
