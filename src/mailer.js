// ============================================================
// LedgrAI — Mailer
// Uses Gmail SMTP (free) — no paid service needed
// Beautiful HTML emails, auto-unsubscribe, deliverability tips
// ============================================================

require('dotenv').config();
const nodemailer = require('nodemailer');

let transporter;

function getTransporter() {
  if (transporter) return transporter;
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: 587,
    secure: false,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
    pool: true,
    maxConnections: 3,
  });
  return transporter;
}

// ── HTML EMAIL WRAPPER ────────────────────────────────────────
function wrapEmail(body, unsubscribeUrl = '#') {
  // Convert plain text to basic HTML paragraphs
  const htmlBody = body
    .split('\n\n')
    .filter(p => p.trim())
    .map(p => {
      // Convert markdown-ish bold
      const formatted = p.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
      // Detect URLs and make them buttons if they look like CTAs
      const withLinks = formatted.replace(
        /\[([^\]]+)\]\((https?:\/\/[^\)]+)\)/g,
        '<a href="$2" style="color:#2D5016;font-weight:600;">$1</a>'
      );
      return `<p style="margin:0 0 16px 0;line-height:1.7;color:#333;">${withLinks}</p>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1.0"/>
<title>LedgrAI</title>
</head>
<body style="margin:0;padding:0;background:#FAF8F4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#FAF8F4;padding:40px 20px;">
  <tr><td align="center">
    <table width="580" cellpadding="0" cellspacing="0" style="max-width:580px;width:100%;">
      <!-- LOGO -->
      <tr><td style="padding-bottom:28px;">
        <a href="${process.env.APP_URL}" style="text-decoration:none;font-size:1.4rem;font-weight:700;color:#0D0D0D;font-family:Georgia,serif;">
          Ledgr<span style="color:#4A7C2F;">AI</span>
        </a>
      </td></tr>
      <!-- CARD -->
      <tr><td style="background:#ffffff;border-radius:16px;padding:40px;border:1px solid #E2DDD6;">
        ${htmlBody}
      </td></tr>
      <!-- FOOTER -->
      <tr><td style="padding-top:24px;text-align:center;font-size:12px;color:#9A9A9A;line-height:1.6;">
        <p style="margin:0 0 8px 0;">LedgrAI · Bookkeeping on Autopilot for Small Business</p>
        <p style="margin:0;">
          <a href="${process.env.APP_URL}" style="color:#9A9A9A;">Website</a> · 
          <a href="${unsubscribeUrl}" style="color:#9A9A9A;">Unsubscribe</a>
        </p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;
}

// ── SEND EMAIL ────────────────────────────────────────────────
async function send({ to, subject, body, unsubscribeUrl, isOwnerReport = false }) {
  if (!to || !subject || !body) {
    console.error('❌ Mailer: missing required fields');
    return false;
  }

  // Don't wrap owner reports
  const html = isOwnerReport
    ? `<pre style="font-family:monospace;font-size:13px;white-space:pre-wrap;padding:20px;">${body}</pre>`
    : wrapEmail(body, unsubscribeUrl);

  try {
    const t = getTransporter();
    await t.sendMail({
      from: `"LedgrAI" <${process.env.SMTP_USER}>`,
      to,
      subject,
      text: body, // Plain text fallback
      html,
      headers: {
        'List-Unsubscribe': `<${unsubscribeUrl}>`,
        'X-Mailer': 'LedgrAI-AutoMailer',
      },
    });
    return true;
  } catch (err) {
    console.error(`❌ Mail failed to ${to}:`, err.message);
    return false;
  }
}

// ── SEND BULK (with rate limiting) ───────────────────────────
async function sendBulk(emails, delayMs = 1000) {
  const results = [];
  for (const email of emails) {
    const result = await send(email);
    results.push({ ...email, success: result });
    await new Promise(r => setTimeout(r, delayMs)); // Rate limit: 1/sec
  }
  return results;
}

// ── TEST CONNECTION ───────────────────────────────────────────
async function testConnection() {
  try {
    const t = getTransporter();
    await t.verify();
    console.log('✅ Email connection verified');
    return true;
  } catch (err) {
    console.error('❌ Email connection failed:', err.message);
    console.error('   Check SMTP_USER and SMTP_PASS in .env');
    return false;
  }
}

module.exports = { send, sendBulk, testConnection };
