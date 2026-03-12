// ============================================================
// MAILER — Uses Resend.com (free tier: 3,000 emails/month)
// Zero config. Just plug in RESEND_API_KEY.
// Falls back to Gmail if Resend unavailable.
// ============================================================

const nodemailer = require('nodemailer');

// Resend via SMTP (free 3,000/mo — best deliverability)
function getTransporter() {
  if (process.env.RESEND_API_KEY) {
    return nodemailer.createTransport({
      host: 'smtp.resend.com',
      port: 465,
      secure: true,
      auth: {
        user: 'resend',
        pass: process.env.RESEND_API_KEY,
      },
    });
  }
  // Gmail fallback
  return nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 587,
    secure: false,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

// Base email wrapper — consistent branding
function wrapEmail(content, email, appUrl) {
  return `<!DOCTYPE html><html><head><meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1"/>
  <style>
    body{margin:0;padding:0;background:#FAF8F4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,sans-serif;}
    .outer{padding:40px 20px;}
    .inner{max-width:560px;margin:0 auto;}
    .logo{font-size:1.4rem;font-weight:800;color:#0D0D0D;margin-bottom:28px;display:block;text-decoration:none;}
    .logo-green{color:#4A7C2F;}
    .card{background:#fff;border-radius:16px;padding:36px;border:1px solid #E2DDD6;box-shadow:0 2px 12px rgba(0,0,0,.06);}
    .footer{text-align:center;margin-top:20px;font-size:0.75rem;color:#9A9A9A;line-height:1.8;}
    .footer a{color:#9A9A9A;text-decoration:underline;}
  </style></head>
  <body><div class="outer"><div class="inner">
    <a href="${appUrl}" class="logo">Ledgr<span class="logo-green">AI</span></a>
    <div class="card">${content}</div>
    <div class="footer">
      LedgrAI · Bookkeeping on Autopilot for Small Business<br/>
      <a href="${appUrl}/unsubscribe?e=${encodeURIComponent(email)}">Unsubscribe</a> &nbsp;·&nbsp;
      <a href="${appUrl}/privacy">Privacy</a>
    </div>
  </div></div></body></html>`;
}

async function sendEmail({ to, subject, html, trackingId }) {
  const appUrl = process.env.APP_URL || 'https://ledgrai.com';
  const transporter = getTransporter();
  const from = process.env.FROM_EMAIL || `"LedgrAI" <hello@ledgrai.com>`;

  // Inject tracking pixel
  const trackPixel = trackingId
    ? `<img src="${appUrl}/track/open/${trackingId}" width="1" height="1" style="display:none"/>`
    : '';

  const wrappedHtml = wrapEmail(html + trackPixel, to, appUrl);

  try {
    await transporter.sendMail({ from, to, subject, html: wrappedHtml });
    console.log(`📧 Sent to ${to}: ${subject}`);
    return true;
  } catch (err) {
    console.error(`❌ Email failed to ${to}:`, err.message);
    return false;
  }
}

// Send email to yourself (owner reports, alerts)
async function sendOwnerAlert(subject, body) {
  const ownerEmail = process.env.OWNER_EMAIL;
  if (!ownerEmail) return;
  await sendEmail({
    to: ownerEmail,
    subject: `[LedgrAI] ${subject}`,
    html: `<p style="font-family:sans-serif;color:#333;line-height:1.7">${body.replace(/\n/g,'<br/>')}</p>`,
  });
}

module.exports = { sendEmail, sendOwnerAlert };
