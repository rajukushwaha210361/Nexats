import { env } from '../config/env.js';
import { BRAND_NAME } from '../constants/brand.js';

/**
 * SMS OTP delivery adapter (ready for MSG91 / Twilio via environment variables).
 * In NODE_ENV=development, safely logs OTP to server console for local testing.
 */
export const sendSmsOtp = async ({ phone, otp }) => {
  const cleanPhone = String(phone || '').trim();
  if (!cleanPhone) {
    return { sent: false, skipped: true, reason: 'missing_phone' };
  }

  const provider = (process.env.SMS_PROVIDER || '').trim().toLowerCase();

  if (provider === 'twilio' && process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
    const sid = process.env.TWILIO_ACCOUNT_SID;
    const token = process.env.TWILIO_AUTH_TOKEN;
    const from = process.env.TWILIO_FROM_NUMBER;
    const auth = Buffer.from(`${sid}:${token}`).toString('base64');
    await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        To: cleanPhone,
        From: from,
        Body: `Your ${BRAND_NAME} recovery OTP is ${otp}. Valid for 10 minutes.`,
      }),
    });
    return { sent: true, provider: 'twilio' };
  }

  if (provider === 'msg91' && process.env.MSG91_AUTH_KEY && process.env.MSG91_TEMPLATE_ID) {
    await fetch('https://control.msg91.com/api/v5/otp', {
      method: 'POST',
      headers: {
        authkey: process.env.MSG91_AUTH_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        template_id: process.env.MSG91_TEMPLATE_ID,
        mobile: cleanPhone.replace(/\D/g, ''),
        otp,
      }),
    });
    return { sent: true, provider: 'msg91' };
  }

  if (env.nodeEnv === 'development') {
    console.log(`[DEV SMS OTP] To: ${cleanPhone} | OTP: ${otp} (valid 10 mins)`);
  }

  return { sent: false, skipped: true, reason: 'sms_not_configured' };
};
