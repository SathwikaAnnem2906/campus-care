const nodemailer = require('nodemailer');

const REQUIRED_SMTP_VARS = ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM'];

function getSmtpConfig() {
  const host = (process.env.SMTP_HOST || '').trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const user = (process.env.SMTP_USER || '').trim();
  const pass = process.env.SMTP_PASS || '';
  const from = (process.env.SMTP_FROM || user || 'no-reply@campuscare.edu').trim();
  const secure = String(process.env.SMTP_SECURE || '').toLowerCase() === 'true' || port === 465;

  // Allow local test/capture SMTP relays when SMTP_HOST is set even without auth
  const isLocalHost = host === '127.0.0.1' || host === 'localhost';
  const configured = Boolean(host && (isLocalHost || (user && pass)));

  return {
    configured,
    host,
    port,
    user,
    pass,
    from,
    secure,
    missingVars: REQUIRED_SMTP_VARS.filter((k) => !(process.env[k] || '').trim()),
  };
}

function isEmailProviderConfigured() {
  return getSmtpConfig().configured;
}

async function sendVerificationEmail({ to, fullName, verificationUrl, expiresHours = 24 }) {
  const cfg = getSmtpConfig();
  if (!cfg.configured) {
    return {
      sent: false,
      configured: false,
      requiredEnv: REQUIRED_SMTP_VARS,
      error:
        'SMTP email provider is not configured in server/.env (set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM).',
    };
  }

  const transportOptions = {
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
  };
  if (cfg.user && cfg.pass) {
    transportOptions.auth = { user: cfg.user, pass: cfg.pass };
  } else {
    transportOptions.tls = { rejectUnauthorized: false };
  }

  const transporter = nodemailer.createTransport(transportOptions);

  const safeName = String(fullName || 'Student').replace(/[<>]/g, '');
  const info = await transporter.sendMail({
    from: cfg.from,
    to,
    subject: 'Verify your CampusCare Student Email Address',
    text: [
      `Hello ${safeName},`,
      '',
      'Thank you for registering on CampusCare.',
      `Please verify your email address within ${expiresHours} hours by opening the link below:`,
      verificationUrl,
      '',
      'If you did not create this account, you can safely ignore this email.',
    ].join('\n'),
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff;">
        <h2 style="color: #0f2942; margin: 0 0 12px;">Verify Your CampusCare Email</h2>
        <p style="color: #334155; font-size: 14px; line-height: 1.6;">
          Hello <strong>${safeName}</strong>,<br />
          Please confirm your email address to activate your CampusCare student account.
        </p>
        <p style="margin: 24px 0;">
          <a href="${verificationUrl}" style="background: #0d9488; color: #ffffff; text-decoration: none; padding: 12px 20px; border-radius: 8px; font-weight: bold; display: inline-block;">
            Verify Email Address
          </a>
        </p>
        <p style="color: #64748b; font-size: 12px; line-height: 1.5;">
          This verification link expires in ${expiresHours} hours and can only be used once.<br />
          Or copy this link: <a href="${verificationUrl}" style="color: #0d9488;">${verificationUrl}</a>
        </p>
      </div>
    `,
  });

  return {
    sent: true,
    configured: true,
    messageId: info.messageId,
  };
}

module.exports = {
  REQUIRED_SMTP_VARS,
  getSmtpConfig,
  isEmailProviderConfigured,
  sendVerificationEmail,
};
