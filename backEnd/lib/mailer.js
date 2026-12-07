import nodemailer from 'nodemailer';

// SRS 3.3/3.4: e-mail via SMTP with STARTTLS. Configure with SMTP_HOST, SMTP_PORT, SMTP_USER,
// SMTP_PASS and MAIL_FROM. Without SMTP_HOST the e-mails are logged to the console (development only).
//
// Gmail: SMTP_HOST=smtp.gmail.com, SMTP_PORT=587, SMTP_USER=<the Gmail address>,
// SMTP_PASS=<16-character app password> (needs 2-Step Verification on that Google account),
// MAIL_FROM="AlgoLens <the same Gmail address>" (Gmail rewrites any other sender).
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

// Report a wrong host or app password at startup instead of on the first sign-up.
if (transporter) {
    transporter.verify()
        .then(() => console.log(`[mail] SMTP ready (${process.env.SMTP_HOST})`))
        .catch((err) => console.error(`[mail] SMTP check failed: ${err.message}`));
} else {
    console.log('[mail] SMTP_HOST not set: e-mails are printed to this console');
}

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Small inline-styled layout; e-mail clients ignore <style> blocks and external CSS.
// `parts` are already-escaped HTML fragments.
function layout({ heading, parts }) {
    return `<!DOCTYPE html>
<html><body style="margin:0;padding:24px;background:#f4f5f7;font-family:Segoe UI,Arial,sans-serif;color:#1f2328">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
           style="max-width:480px;background:#ffffff;border:1px solid #e1e4e8;border-radius:8px">
      <tr><td style="padding:20px 24px;border-bottom:1px solid #e1e4e8;font-size:18px;font-weight:600">AlgoLens</td></tr>
      <tr><td style="padding:24px;font-size:15px;line-height:1.5">
        <h1 style="margin:0 0 16px;font-size:20px">${heading}</h1>
        ${parts.join('\n        ')}
      </td></tr>
    </table>
    <p style="font-size:12px;color:#6a737d">You received this e-mail because of activity on your AlgoLens account.</p>
  </td></tr></table>
</body></html>`;
}

const p = (html) => `<p style="margin:0 0 16px">${html}</p>`;
const button = (href, label) =>
    `<p style="margin:0 0 16px"><a href="${escapeHtml(href)}" style="display:inline-block;padding:10px 18px;` +
    `background:#2563eb;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:600">${label}</a></p>`;
const codeBox = (code) =>
    `<p style="margin:0 0 16px;font-size:28px;font-weight:700;letter-spacing:6px;font-family:Consolas,monospace">${code}</p>`;

async function send(to, subject, text, html) {
    if (!transporter) {
        if (process.env.NODE_ENV === 'production') throw new Error('SMTP_HOST is not configured');
        console.log(`[mail] to=${to} subject="${subject}"\n${text}`);
        return;
    }
    await transporter.sendMail({ from: FROM, to, subject, text, html });
}

export function sendVerificationEmail(user, token) {
    const link = `${APP_URL}/verify-email?token=${encodeURIComponent(token)}`;
    const name = escapeHtml(user.full_name);
    return send(user.email, 'Verify your AlgoLens account',
        `Hi ${user.full_name},\n\nConfirm your e-mail address by opening this link (valid for 24 hours):\n${link}\n`,
        layout({ heading: 'Verify your e-mail address', parts: [
            p(`Hi ${name},`),
            p('Confirm your e-mail address to finish setting up your account. The link is valid for 24 hours.'),
            button(link, 'Verify e-mail'),
            p(`<span style="font-size:13px;color:#6a737d">Or paste this link into your browser:<br>${escapeHtml(link)}</span>`),
        ] }));
}

export function sendPasswordResetEmail(user, token) {
    const link = `${APP_URL}/reset-password?token=${encodeURIComponent(token)}`;
    const name = escapeHtml(user.full_name);
    return send(user.email, 'Reset your AlgoLens password',
        `Hi ${user.full_name},\n\nReset your password with this link (valid for 30 minutes, single use):\n${link}\n\n` +
        `If you didn't ask for this, you can ignore this e-mail.\n`,
        layout({ heading: 'Reset your password', parts: [
            p(`Hi ${name},`),
            p('Use the button below to choose a new password. The link is valid for 30 minutes and works once.'),
            button(link, 'Reset password'),
            p(`<span style="font-size:13px;color:#6a737d">Or paste this link into your browser:<br>${escapeHtml(link)}</span>`),
            p("If you didn't ask for this, you can ignore this e-mail."),
        ] }));
}

const CODE_PURPOSES = {
    LOGIN: { subject: 'Your AlgoLens login code', action: 'finish logging in' },
    ENABLE: { subject: 'Turn on two-step login', action: 'turn on two-step login for your account' },
    DISABLE: { subject: 'Turn off two-step login', action: 'turn off two-step login for your account' },
    DELETE: { subject: 'Confirm account deletion', action: 'permanently delete your AlgoLens account' },
};

// Two-factor and confirmation codes (valid for 10 minutes, see TWO_FACTOR_TTL_MS).
export function sendCodeEmail(user, code, purpose) {
    const { subject, action } = CODE_PURPOSES[purpose];
    const name = escapeHtml(user.full_name);
    return send(user.email, subject,
        `Hi ${user.full_name},\n\nYour code to ${action} is: ${code}\n\nIt is valid for 10 minutes. ` +
        `If you didn't request it, change your password.\n`,
        layout({ heading: subject, parts: [
            p(`Hi ${name},`),
            p(`Enter this code to ${action}. It is valid for 10 minutes.`),
            codeBox(code),
            p("If you didn't request this code, someone may know your password: change it."),
        ] }));
}
