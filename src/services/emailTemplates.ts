const escapeHtml = (value: string) =>
    value.replace(/[&<>"']/g, character => {
        const entities: Record<string, string> = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;',
        };
        return entities[character];
    });

const emailLayout = (title: string, content: string) => `
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${escapeHtml(title)}</title>
  </head>
  <body style="margin:0;padding:24px;background:#f3f5f8;font-family:Arial,sans-serif;color:#14213d;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background:#fff;border:1px solid #e5e9f0;border-radius:12px;">
      <tr>
        <td style="padding:32px 28px;">
          <h1 style="margin:0 0 20px;font-size:24px;line-height:1.3;">${escapeHtml(title)}</h1>
          ${content}
          <p style="margin:28px 0 0;color:#6b7280;font-size:13px;line-height:1.6;">If you did not request this, you can ignore this email.</p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

const actionLink = (url: string, label: string) =>
    `<p style="margin:24px 0;"><a href="${escapeHtml(url)}" style="display:inline-block;padding:13px 22px;background:#14a08e;color:#fff;text-decoration:none;border-radius:7px;font-weight:bold;">${escapeHtml(label)}</a></p>`;

export const verificationEmail = (url: string, isResend: boolean) =>
    emailLayout(
        isResend ? 'Verify Your Email Address' : 'Welcome!',
        `<p style="color:#4b5563;line-height:1.7;">Please verify your email address to activate your account.</p>
         ${actionLink(url, 'Verify My Email')}
         <p style="color:#6b7280;font-size:13px;line-height:1.6;">This verification link expires in 24 hours. If it expires, request another verification email.</p>`
    );

export const passwordResetEmail = (url: string) =>
    emailLayout(
        'Password Reset Request',
        `<p style="color:#4b5563;line-height:1.7;">We received a request to reset your password.</p>
         ${actionLink(url, 'Reset Password')}
         <p style="color:#6b7280;font-size:13px;line-height:1.6;">This link expires in one hour. If you did not request a reset, you can ignore this email.</p>`
    );

export const passwordChangedEmail = (name: string) =>
    emailLayout(
        'Your Password Was Changed',
        `<p style="color:#4b5563;line-height:1.7;">Hello ${escapeHtml(name)}, your account password was successfully changed.</p>
         <p style="color:#4b5563;line-height:1.7;">If you did not make this change, contact support immediately to secure your account.</p>`
    );

export const adminAccountCreatedEmail = (name: string, loginUrl: string) =>
    emailLayout(
        'Administrator Account Created',
        `<p style="color:#4b5563;line-height:1.7;">Hello ${escapeHtml(name)}, your administrator account has been created.</p>
         ${actionLink(loginUrl, 'Sign In')}
         <p style="color:#6b7280;font-size:13px;line-height:1.6;">Sign in using the credentials provided to you securely. This email will never contain your password.</p>`
    );
