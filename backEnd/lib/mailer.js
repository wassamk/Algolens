import nodemailer from 'nodemailer';

// SRS 3.3/3.4: e-mail via SMTP with STARTTLS. Configure with SMTP_HOST, SMTP_PORT, SMTP_USER,
// SMTP_PASS and MAIL_FROM. Without SMTP_HOST the links are logged to the console (development only).
const APP_URL = process.env.APP_URL || 'http://localhost:5173';
const FROM = process.env.MAIL_FROM || 'AlgoLens <no-reply@algolens.local>';

const transporter = process.env.SMTP_HOST
    ? nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: Number(process.env.SMTP_PORT) === 465,
        requireTLS: Number(process.env.SMTP_PORT || 587) !== 465,
        auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    })
    : null;

async function send(to, subject, text) {
    if (!transporter) {
        if (process.env.NODE_ENV === 'production') throw new Error('SMTP_HOST is not configured');
        console.log(`[mail] to=${to} subject="${subject}"\n${text}`);
        return;
    }
    await transporter.sendMail({ from: FROM, to, subject, text });
}

export function sendVerificationEmail(user, token) {
    const link = `${APP_URL}/verify-email?token=${encodeURIComponent(token)}`;
    return send(user.email, 'Verify your AlgoLens account',
        `Hi ${user.full_name},\n\nConfirm your e-mail address by opening this link (valid for 24 hours):\n${link}\n`);
}

export function sendPasswordResetEmail(user, token) {
    const link = `${APP_URL}/reset-password?token=${encodeURIComponent(token)}`;
    return send(user.email, 'Reset your AlgoLens password',
        `Hi ${user.full_name},\n\nReset your password with this link (valid for 30 minutes, single use):\n${link}\n\n` +
        `If you didn't ask for this, you can ignore this e-mail.\n`);
}
