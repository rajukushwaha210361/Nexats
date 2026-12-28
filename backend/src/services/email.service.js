import { env } from '../config/env.js';
import { BRAND_NAME, BRAND_SHORT_NAME, BRAND_TRUST_LINE, SUPPORT_EMAIL } from '../constants/brand.js';
import { isEmailConfigured, sendEmail } from '../utils/sendEmail.js';

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const formatAmountINR = (amount) => {
  const num = Number(amount);
  if (!Number.isFinite(num) || num <= 0) return 'Free';
  return `₹${num.toLocaleString('en-IN')}`;
};

const wrapTemplate = ({ title, preheader, bodyHtml }) => `
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(title)}</title>
  </head>
  <body style="margin:0;padding:0;background:#f8fafc;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#0f172a;">
    <span style="display:none;max-height:0;overflow:hidden;">${escapeHtml(preheader)}</span>
    <table width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px;">
      <tr>
        <td align="center">
          <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
            <tr>
              <td style="background:#4f46e5;padding:18px 24px;color:#ffffff;">
                <strong style="font-size:18px;letter-spacing:-0.01em;">${escapeHtml(BRAND_NAME)}</strong>
              </td>
            </tr>
            <tr>
              <td style="padding:24px;font-size:14px;line-height:1.6;color:#334155;">
                ${bodyHtml}
              </td>
            </tr>
            <tr>
              <td style="padding:16px 24px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">
                ${escapeHtml(BRAND_TRUST_LINE)} &bull; Questions? Contact us at
                <a href="mailto:${escapeHtml(SUPPORT_EMAIL)}" style="color:#4f46e5;text-decoration:none;">${escapeHtml(SUPPORT_EMAIL)}</a>.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>
`;

export { isEmailConfigured };

export const sendWelcomeEmail = async ({ to, fullName }) => {
  const baseUrl = (env.frontendUrl || 'http://localhost:5173').replace(/\/+$/, '');
  const loginUrl = `${baseUrl}/login`;
  const subject = `Welcome to ${BRAND_NAME}!`;
  const text = [
    `Hi ${fullName},`,
    '',
    `Welcome to ${BRAND_NAME}! Your student account has been created.`,
    `Sign in anytime at: ${loginUrl}`,
    '',
    `— Team ${BRAND_NAME}`,
  ].join('\n');

  const html = wrapTemplate({
    title: subject,
    preheader: `Welcome to ${BRAND_NAME} — your account is ready.`,
    bodyHtml: `
      <h1 style="margin:0 0 12px;font-size:20px;color:#0f172a;">Welcome to ${escapeHtml(BRAND_NAME)}!</h1>
      <p style="margin:0 0 14px;">Hi <strong>${escapeHtml(fullName)}</strong>,</p>
      <p style="margin:0 0 16px;">
        Your student account is now registered. You can explore virtual internships, access digital study notes, and track your certificates from your dashboard.
      </p>
      <p style="margin:0 0 18px;text-align:center;">
        <a href="${escapeHtml(loginUrl)}" style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:12px 24px;border-radius:8px;">
          Sign In to Portal
        </a>
      </p>
    `,
  });

  return sendEmail({ to, subject, text, html });
};

export const sendPaymentSubmittedConfirmation = async ({
  to,
  fullName,
  itemTitle,
  amount,
  utrNumber,
  enrollmentId,
}) => {
  const formattedAmount = formatAmountINR(amount);
  const subject = `Payment Proof Submitted — ${itemTitle} | ${BRAND_SHORT_NAME}`;
  const text = [
    `Hi ${fullName},`,
    '',
    `We have received your payment details for "${itemTitle}".`,
    `Reference ID: ${enrollmentId}`,
    `Amount: ${formattedAmount}`,
    utrNumber ? `UTR / Transaction ID: ${utrNumber}` : '',
    '',
    'After payment verification, we will send you the offer letter.',
    '',
    `— Team ${BRAND_NAME}`,
  ]
    .filter(Boolean)
    .join('\n');

  const html = wrapTemplate({
    title: subject,
    preheader: `Payment proof received for ${itemTitle}.`,
    bodyHtml: `
      <h1 style="margin:0 0 12px;font-size:20px;color:#0f172a;">Payment Proof Received</h1>
      <p style="margin:0 0 14px;">Hi <strong>${escapeHtml(fullName)}</strong>,</p>
      <p style="margin:0 0 16px;">
        We have received your payment submission for <strong>${escapeHtml(itemTitle)}</strong> and queued it for verification.
      </p>
      <table width="100%" cellpadding="0" cellspacing="0" style="background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:12px 16px;margin-bottom:16px;font-size:13px;">
        <tr><td style="padding:4px 0;color:#92400e;">Reference ID</td><td align="right" style="padding:4px 0;font-family:monospace;color:#78350f;">${escapeHtml(enrollmentId)}</td></tr>
        <tr><td style="padding:4px 0;color:#92400e;">Amount</td><td align="right" style="padding:4px 0;font-weight:700;color:#78350f;">${escapeHtml(formattedAmount)}</td></tr>
        ${
          utrNumber
            ? `<tr><td style="padding:4px 0;color:#92400e;">UTR / Transaction ID</td><td align="right" style="padding:4px 0;font-family:monospace;color:#78350f;">${escapeHtml(utrNumber)}</td></tr>`
            : ''
        }
      </table>
      <p style="margin:0;padding:10px 14px;background:#f8fafc;border-left:3px solid #4f46e5;font-size:13px;color:#334155;">
        <strong>Note:</strong> After payment verification, we will send you the offer letter.
      </p>
    `,
  });

  return sendEmail({ to, subject, text, html });
};

export const sendRegistrationConfirmation = async ({
  to,
  fullName,
  itemTitle,
  amount,
  enrollmentId,
}) => {
  const formattedAmount = formatAmountINR(amount);
  const subject = `Registration Confirmed — ${itemTitle} | ${BRAND_SHORT_NAME}`;
  const text = [
    `Hi ${fullName},`,
    '',
    `Thank you for registering for "${itemTitle}" on ${BRAND_NAME}.`,
    `Reference ID: ${enrollmentId}`,
    `Certificate Name: ${fullName}`,
    `Amount: ${formattedAmount}`,
    '',
    amount > 0
      ? 'If you have not submitted your 12-digit UPI UTR number yet, please complete the payment step to confirm your enrollment. Manual UPI payments are verified within 24 business hours.'
      : 'Your free registration is recorded and our team will share next steps shortly.',
    '',
    `If you notice any spelling error in your certificate name, contact ${SUPPORT_EMAIL}.`,
    '',
    `— Team ${BRAND_NAME}`,
  ].join('\n');

  const html = wrapTemplate({
    title: subject,
    preheader: `Your registration for ${itemTitle} has been received.`,
    bodyHtml: `
      <h1 style="margin:0 0 12px;font-size:20px;color:#0f172a;">Registration Received</h1>
      <p style="margin:0 0 14px;">Hi <strong>${escapeHtml(fullName)}</strong>,</p>
      <p style="margin:0 0 16px;">
        Thank you for registering for <strong>${escapeHtml(itemTitle)}</strong> on ${escapeHtml(BRAND_NAME)}.
      </p>
      <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px 16px;margin-bottom:16px;font-size:13px;">
        <tr><td style="padding:4px 0;color:#64748b;">Reference ID</td><td align="right" style="padding:4px 0;font-family:monospace;color:#0f172a;">${escapeHtml(enrollmentId)}</td></tr>
        <tr><td style="padding:4px 0;color:#64748b;">Certificate Name</td><td align="right" style="padding:4px 0;font-weight:600;color:#0f172a;">${escapeHtml(fullName)}</td></tr>
        <tr><td style="padding:4px 0;color:#64748b;">Amount</td><td align="right" style="padding:4px 0;font-weight:600;color:#0f172a;">${escapeHtml(formattedAmount)}</td></tr>
      </table>
      <p style="margin:0 0 12px;">
        ${
          amount > 0
            ? 'Please complete your UPI payment and submit your 12-digit UTR number if you have not already. Payments are typically verified within <strong>24 business hours</strong>.'
            : 'Your registration is confirmed. Our team will share access details shortly.'
        }
      </p>
      <p style="margin:0;font-size:12px;color:#64748b;">
        Need a correction to your certificate name? Write to us right away at ${escapeHtml(SUPPORT_EMAIL)}.
      </p>
    `,
  });

  return sendEmail({ to, subject, text, html });
};

export const sendPaymentVerified = async ({
  to,
  fullName,
  itemTitle,
  amount,
  utrNumber,
  enrollmentId,
}) => {
  const formattedAmount = formatAmountINR(amount);
  const subject = `Payment Verified — ${itemTitle} | ${BRAND_SHORT_NAME}`;
  const text = [
    `Hi ${fullName},`,
    '',
    `Great news! Your payment for "${itemTitle}" has been verified.`,
    `Reference ID: ${enrollmentId}`,
    `Amount Verified: ${formattedAmount}`,
    utrNumber ? `UTR Number: ${utrNumber}` : '',
    '',
    'Your enrollment is now confirmed. We will share onboarding/resource access instructions soon.',
    '',
    `— Team ${BRAND_NAME}`,
  ]
    .filter(Boolean)
    .join('\n');

  const html = wrapTemplate({
    title: subject,
    preheader: `Your payment of ${formattedAmount} for ${itemTitle} is verified.`,
    bodyHtml: `
      <h1 style="margin:0 0 12px;font-size:20px;color:#0f172a;">Payment Verified</h1>
      <p style="margin:0 0 14px;">Hi <strong>${escapeHtml(fullName)}</strong>,</p>
      <p style="margin:0 0 16px;">
        Your payment for <strong>${escapeHtml(itemTitle)}</strong> has been verified and your enrollment is now <strong>confirmed</strong>.
      </p>
      <table width="100%" cellpadding="0" cellspacing="0" style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:8px;padding:12px 16px;margin-bottom:16px;font-size:13px;">
        <tr><td style="padding:4px 0;color:#065f46;">Reference ID</td><td align="right" style="padding:4px 0;font-family:monospace;color:#064e3b;">${escapeHtml(enrollmentId)}</td></tr>
        <tr><td style="padding:4px 0;color:#065f46;">Amount Verified</td><td align="right" style="padding:4px 0;font-weight:700;color:#064e3b;">${escapeHtml(formattedAmount)}</td></tr>
        ${
          utrNumber
            ? `<tr><td style="padding:4px 0;color:#065f46;">UTR Number</td><td align="right" style="padding:4px 0;font-family:monospace;color:#064e3b;">${escapeHtml(utrNumber)}</td></tr>`
            : ''
        }
      </table>
      <p style="margin:0;">
        Your Offer Letter &amp; unlocked program resources are now ready in your Student Dashboard.
      </p>
    `,
  });

  return sendEmail({ to, subject, text, html });
};

export const sendTaskStatusUpdate = async ({
  to,
  fullName,
  programTitle,
  status,
  feedback = '',
}) => {
  const isApproved = status === 'approved';
  const subject = isApproved
    ? `Task Proof Approved — ${programTitle} | ${BRAND_SHORT_NAME}`
    : `Action Needed: Task Resubmission Requested — ${programTitle} | ${BRAND_SHORT_NAME}`;
  const text = [
    `Hi ${fullName},`,
    '',
    isApproved
      ? `Your weekly LinkedIn task submission for "${programTitle}" has been approved! Your certificate has been unlocked.`
      : `Changes were requested on your weekly LinkedIn submission for "${programTitle}".`,
    feedback ? `Reviewer Feedback: ${feedback}` : '',
    '',
    `— Team ${BRAND_NAME}`,
  ]
    .filter(Boolean)
    .join('\n');

  const html = wrapTemplate({
    title: subject,
    preheader: isApproved
      ? `Your submission for ${programTitle} is approved.`
      : `Feedback on your submission for ${programTitle}.`,
    bodyHtml: `
      <h1 style="margin:0 0 12px;font-size:20px;color:#0f172a;">
        ${isApproved ? 'Submission Approved' : 'Resubmission Requested'}
      </h1>
      <p style="margin:0 0 14px;">Hi <strong>${escapeHtml(fullName)}</strong>,</p>
      <p style="margin:0 0 16px;">
        ${
          isApproved
            ? `Your weekly LinkedIn proof for <strong>${escapeHtml(programTitle)}</strong> has been approved and your certificate is now unlocked in your dashboard.`
            : `A reviewer requested updates to your weekly LinkedIn submission for <strong>${escapeHtml(programTitle)}</strong>.`
        }
      </p>
      ${
        feedback
          ? `<div style="padding:12px 16px;background:#fef2f2;border:1px solid #fecaca;border-radius:8px;font-size:13px;color:#991b1b;margin-bottom:14px;"><strong>Feedback:</strong> ${escapeHtml(feedback)}</div>`
          : ''
      }
    `,
  });

  return sendEmail({ to, subject, text, html });
};

export const sendUserIdRecoveryEmail = async ({ to, fullName, userId, role = 'student' }) => {
  const baseUrl = (env.frontendUrl || 'http://localhost:5173').replace(/\/+$/, '');
  const loginUrl = `${baseUrl}/login`;
  const subject = `Your ${BRAND_SHORT_NAME} Account & User ID Details`;
  const text = [
    `Hi ${fullName},`,
    '',
    `Here are your ${BRAND_NAME} account details:`,
    `User / Student ID: ${userId}`,
    `Registered Login Email: ${to}`,
    `Account Role: ${role}`,
    '',
    `Sign in at: ${loginUrl}`,
    '',
    `— Team ${BRAND_NAME}`,
  ].join('\n');

  const html = wrapTemplate({
    title: subject,
    preheader: `Your ${BRAND_SHORT_NAME} User ID and login email details.`,
    bodyHtml: `
      <h1 style="margin:0 0 12px;font-size:20px;color:#0f172a;">Account ID Recovery</h1>
      <p style="margin:0 0 14px;">Hi <strong>${escapeHtml(fullName)}</strong>,</p>
      <p style="margin:0 0 16px;">
        We received a request to recover your ${escapeHtml(BRAND_NAME)} User ID. Here are your account details:
      </p>
      <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px 16px;margin-bottom:18px;font-size:13px;">
        <tr><td style="padding:4px 0;color:#64748b;">User / Portal ID</td><td align="right" style="padding:4px 0;font-family:monospace;font-weight:700;color:#0f172a;">${escapeHtml(userId)}</td></tr>
        <tr><td style="padding:4px 0;color:#64748b;">Login Email</td><td align="right" style="padding:4px 0;font-weight:600;color:#0f172a;">${escapeHtml(to)}</td></tr>
        <tr><td style="padding:4px 0;color:#64748b;">Role</td><td align="right" style="padding:4px 0;text-transform:capitalize;color:#0f172a;">${escapeHtml(role)}</td></tr>
      </table>
      <p style="margin:0;text-align:center;">
        <a href="${escapeHtml(loginUrl)}" style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:12px 24px;border-radius:8px;">
          Go to Sign In
        </a>
      </p>
    `,
  });

  return sendEmail({ to, subject, text, html });
};

export const sendCertificateIssued = async ({
  to,
  fullName,
  programTitle,
  domain,
  certId,
  verifyUrl,
  pdfBuffer = null,
}) => {
  const resolvedVerifyUrl =
    verifyUrl || `${(env.frontendUrl || 'http://localhost:5173').replace(/\/+$/, '')}/verify/${encodeURIComponent(certId)}`;
  const subject = `Certificate Issued — ${certId} | ${BRAND_SHORT_NAME}`;
  const text = [
    `Hi ${fullName},`,
    '',
    `Congratulations! Your ${BRAND_NAME} certificate for "${programTitle}" (${domain}) has been issued.`,
    `Certificate ID: ${certId}`,
    `Verify online: ${resolvedVerifyUrl}`,
    '',
    'Share this link on LinkedIn, resumes, and college portals for instant verification.',
    '',
    `— Team ${BRAND_NAME}`,
  ].join('\n');

  const html = wrapTemplate({
    title: subject,
    preheader: `Congratulations! Your certificate ${certId} is ready to verify.`,
    bodyHtml: `
      <h1 style="margin:0 0 12px;font-size:20px;color:#0f172a;">Your Certificate Is Ready!</h1>
      <p style="margin:0 0 14px;">Hi <strong>${escapeHtml(fullName)}</strong>,</p>
      <p style="margin:0 0 16px;">
        Congratulations on completing <strong>${escapeHtml(programTitle)}</strong> (${escapeHtml(domain)}). Your official ${escapeHtml(BRAND_NAME)} credential has been issued.
      </p>
      <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px 16px;margin-bottom:20px;font-size:13px;">
        <tr><td style="padding:4px 0;color:#64748b;">Certificate ID</td><td align="right" style="padding:4px 0;font-family:monospace;font-weight:700;color:#0f172a;">${escapeHtml(certId)}</td></tr>
        <tr><td style="padding:4px 0;color:#64748b;">Domain</td><td align="right" style="padding:4px 0;color:#0f172a;">${escapeHtml(domain)}</td></tr>
      </table>
      <p style="margin:0 0 20px;text-align:center;">
        <a href="${escapeHtml(resolvedVerifyUrl)}" style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:12px 24px;border-radius:8px;">
          Verify Certificate Online
        </a>
      </p>
      <p style="margin:0;font-size:12px;color:#64748b;word-break:break-all;">
        Direct link: <a href="${escapeHtml(resolvedVerifyUrl)}" style="color:#4f46e5;">${escapeHtml(resolvedVerifyUrl)}</a>
      </p>
    `,
  });

  const safeCertFile = String(certId || 'Certificate').replace(/[^a-zA-Z0-9_-]+/g, '-');
  return sendEmail({
    to,
    subject,
    text,
    html,
    attachments: pdfBuffer
      ? [
          {
            filename: `Nexa-Certificate-${safeCertFile}.pdf`,
            content: pdfBuffer,
            contentType: 'application/pdf',
          },
        ]
      : [],
  });
};

export const sendVerificationOtp = async ({ to, fullName, otp, purpose = 'email change' }) => {
  if (env.nodeEnv === 'development' && !isEmailConfigured()) {
    console.log(`[DEV EMAIL OTP] To: ${to} | Purpose: ${purpose} | OTP: ${otp}`);
  }
  const subject = `Your ${BRAND_SHORT_NAME} Verification Code (${otp})`;
  const text = [
    `Hi ${fullName},`,
    '',
    `Your verification code for ${purpose} on ${BRAND_NAME} is: ${otp}`,
    'This code expires in 10 minutes. Do not share it with anyone.',
    '',
    `— Team ${BRAND_NAME}`,
  ].join('\n');

  const html = wrapTemplate({
    title: subject,
    preheader: `Your verification code is ${otp}.`,
    bodyHtml: `
      <h1 style="margin:0 0 12px;font-size:20px;color:#0f172a;">Verification Code</h1>
      <p style="margin:0 0 14px;">Hi <strong>${escapeHtml(fullName)}</strong>,</p>
      <p style="margin:0 0 16px;">Use the 6-digit code below to verify your ${escapeHtml(purpose)} request:</p>
      <div style="margin:0 0 16px;padding:14px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;text-align:center;font-family:monospace;font-size:28px;font-weight:700;letter-spacing:0.25em;color:#4f46e5;">
        ${escapeHtml(otp)}
      </div>
      <p style="margin:0;font-size:12px;color:#64748b;">This code expires in 10 minutes. If you did not request this, you can safely ignore this email.</p>
    `,
  });

  return sendEmail({ to, subject, text, html });
};

export const sendEmailVerificationLink = async ({ to, fullName, verifyUrl }) => {
  const subject = `Verify your email address | ${BRAND_SHORT_NAME}`;
  const text = `Hi ${fullName},\n\nVerify your ${BRAND_NAME} email address using this link (expires in 24 hours):\n${verifyUrl}\n\n— Team ${BRAND_NAME}`;
  const html = wrapTemplate({
    title: subject,
    preheader: `Confirm your email address to verify your ${BRAND_SHORT_NAME} account.`,
    bodyHtml: `
      <h1 style="margin:0 0 12px;font-size:20px;color:#0f172a;">Verify Your Email</h1>
      <p style="margin:0 0 14px;">Hi <strong>${escapeHtml(fullName)}</strong>,</p>
      <p style="margin:0 0 20px;">Click the button below to verify your email address (valid for 24 hours):</p>
      <p style="margin:0 0 20px;text-align:center;">
        <a href="${escapeHtml(verifyUrl)}" style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:12px 24px;border-radius:8px;">
          Verify Email
        </a>
      </p>
      <p style="margin:0;font-size:12px;color:#64748b;word-break:break-all;">${escapeHtml(verifyUrl)}</p>
    `,
  });
  return sendEmail({ to, subject, text, html });
};

export const sendPasswordResetLink = async ({ to, fullName, resetUrl }) => {
  const subject = `Reset your ${BRAND_SHORT_NAME} password`;
  const text = `Hi ${fullName},\n\nReset your password using this link (expires in 30 minutes):\n${resetUrl}\n\nIf you did not request this, ignore this email.\n\n— Team ${BRAND_NAME}`;
  const html = wrapTemplate({
    title: subject,
    preheader: `Reset your ${BRAND_SHORT_NAME} account password.`,
    bodyHtml: `
      <h1 style="margin:0 0 12px;font-size:20px;color:#0f172a;">Reset Your Password</h1>
      <p style="margin:0 0 14px;">Hi <strong>${escapeHtml(fullName)}</strong>,</p>
      <p style="margin:0 0 20px;">Use the link below to set a new password (expires in 30 minutes):</p>
      <p style="margin:0 0 20px;text-align:center;">
        <a href="${escapeHtml(resetUrl)}" style="display:inline-block;background:#0f172a;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:12px 24px;border-radius:8px;">
          Reset Password
        </a>
      </p>
      <p style="margin:0;font-size:12px;color:#64748b;word-break:break-all;">${escapeHtml(resetUrl)}</p>
    `,
  });
  return sendEmail({ to, subject, text, html });
};


export const sendOfferLetterEmail = async ({
  to,
  studentName,
  internshipTitle,
  offerRefId,
  pdfBuffer,
}) => {
  const safeRef = String(offerRefId || 'NX-OFR').replace(/[^a-zA-Z0-9_-]+/g, '-');
  const fileName = `Nexa-Offer-Letter-${safeRef}.pdf`;
  const subject = `Internship Offer Letter (${offerRefId}) — ${internshipTitle} | ${BRAND_SHORT_NAME}`;
  const text = [
    `Hi ${studentName},`,
    '',
    `Congratulations! Your payment for "${internshipTitle}" has been verified.`,
    `Your official Internship Offer Letter (Ref ID: ${offerRefId}) is attached to this email.`,
    '',
    'You can also download your Offer Letter and view your weekly tasks inside your Student Dashboard.',
    '',
    `— Team ${BRAND_NAME}`,
  ].join('\n');

  const html = wrapTemplate({
    title: subject,
    preheader: `Your ${BRAND_NAME} Internship Offer Letter (${offerRefId}) is attached.`,
    bodyHtml: `
      <h1 style="margin:0 0 12px;font-size:20px;color:#0f172a;">Congratulations — Offer Letter Ready!</h1>
      <p style="margin:0 0 14px;">Hi <strong>${escapeHtml(studentName)}</strong>,</p>
      <p style="margin:0 0 16px;">
        Your payment for <strong>${escapeHtml(internshipTitle)}</strong> has been verified. Please find your official <strong>Internship Offer Letter</strong> attached to this email.
      </p>
      <table width="100%" cellpadding="0" cellspacing="0" style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:8px;padding:12px 16px;margin-bottom:16px;font-size:13px;">
        <tr><td style="padding:4px 0;color:#065f46;">Offer Ref. ID</td><td align="right" style="padding:4px 0;font-family:monospace;font-weight:700;color:#064e3b;">${escapeHtml(offerRefId)}</td></tr>
        <tr><td style="padding:4px 0;color:#065f46;">Program</td><td align="right" style="padding:4px 0;font-weight:600;color:#064e3b;">${escapeHtml(internshipTitle)}</td></tr>
      </table>
      <p style="margin:0;font-size:13px;color:#334155;">
        You can now access your weekly tasks and submit your LinkedIn proof directly from your Student Dashboard.
      </p>
    `,
  });

  return sendEmail({
    to,
    subject,
    text,
    html,
    attachments: pdfBuffer
      ? [
          {
            filename: fileName,
            content: pdfBuffer,
            contentType: 'application/pdf',
          },
        ]
      : [],
  });
};
