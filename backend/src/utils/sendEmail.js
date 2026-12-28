import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

let cachedTransporter = null;
let missingWarned = false;

export const isEmailConfigured = () =>
  Boolean(env.smtp.host && env.smtp.user && env.smtp.pass);

const getTransporter = () => {
  if (!isEmailConfigured()) {
    if (!missingWarned) {
      console.warn(
        '[email] EMAIL_HOST/EMAIL_USER/EMAIL_PASS are not configured. Transactional emails will be skipped.',
      );
      missingWarned = true;
    }
    return null;
  }

  if (!cachedTransporter) {
    const port = Number(env.smtp.port) || 465;
    cachedTransporter = nodemailer.createTransport({
      host: env.smtp.host,
      port,
      secure: port === 465 ? true : Boolean(env.smtp.secure),
      auth: {
        user: env.smtp.user,
        pass: env.smtp.pass,
      },
    });
  }

  return cachedTransporter;
};

/**
 * Send an email via configured SMTP (port 465 SSL by default) without throwing on failure.
 */
export const sendEmail = async ({ to, subject, text, html, attachments }) => {
  if (!to) {
    return { sent: false, skipped: true, reason: 'missing_recipient' };
  }

  const transporter = getTransporter();
  if (!transporter) {
    return { sent: false, skipped: true, reason: 'smtp_not_configured' };
  }

  try {
    const info = await transporter.sendMail({
      from: env.smtp.from,
      to,
      subject,
      text,
      html,
      ...(Array.isArray(attachments) && attachments.length > 0 ? { attachments } : {}),
    });
    return { sent: true, messageId: info.messageId };
  } catch (error) {
    console.error(`[email] Failed to send "${subject}" to ${to}:`, error.message);
    return { sent: false, skipped: false, error: error.message };
  }
};

export default sendEmail;
