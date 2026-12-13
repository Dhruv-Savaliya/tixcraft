import type { MailMessage } from './mail.service';

type Template = Omit<MailMessage, 'to'>;

export interface BookingMailData {
  id: string;
  eventName: string;
  venue: string;
  startsAt: Date;
  tickets: number;
  totalMinor: number;
}

const esc = (v: string): string =>
  v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const inr = (minor: number): string => `₹${(minor / 100).toLocaleString('en-IN')}`;
const ist = (d: Date): string =>
  `${d.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })} IST`;

/** One layout for every email: table-based so it renders in Gmail/Outlook, no external images. */
function layout(opts: {
  preheader: string;
  heading: string;
  body: string[];
  button?: { label: string; url: string };
  footnote: string;
}): string {
  const paras = opts.body
    .map((p) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.55;color:#1f1b2e">${p}</p>`)
    .join('');
  const button = opts.button
    ? `<p style="margin:24px 0"><a href="${esc(opts.button.url)}" style="display:inline-block;background:#6d28d9;color:#ffffff;text-decoration:none;font-weight:600;font-size:16px;padding:14px 28px;border-radius:8px">${esc(opts.button.label)}</a></p><p style="margin:0 0 16px;font-size:13px;line-height:1.5;color:#5b5670">Button not working? Paste this link into your browser:<br><a href="${esc(opts.button.url)}" style="color:#6d28d9;word-break:break-all">${esc(opts.button.url)}</a></p>`
    : '';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(opts.heading)}</title></head><body style="margin:0;background:#f4f2f9;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"><span style="display:none;max-height:0;overflow:hidden">${esc(opts.preheader)}</span><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f2f9;padding:24px 12px"><tr><td align="center"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:12px;overflow:hidden"><tr><td style="background:#6d28d9;padding:20px 28px;color:#ffffff;font-size:20px;font-weight:700;letter-spacing:.2px">Tixcraft</td></tr><tr><td style="padding:28px"><h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:#1f1b2e">${esc(opts.heading)}</h1>${paras}${button}<p style="margin:24px 0 0;font-size:13px;line-height:1.5;color:#5b5670">${opts.footnote}</p></td></tr></table></td></tr></table></body></html>`;
}

const greeting = (name: string | null): string => (name ? `Hi ${name},` : 'Hi,');

export function verifyEmailEmail(appUrl: string, token: string, name: string | null): Template {
  const url = `${appUrl}/verify-email?token=${encodeURIComponent(token)}`;
  return {
    subject: 'Verify your Tixcraft email',
    html: layout({
      preheader: 'Confirm your email to finish setting up your account.',
      heading: 'Verify your email',
      body: [
        esc(greeting(name)),
        'Confirm this address to finish setting up your Tixcraft account. The link works for 30 minutes.',
      ],
      button: { label: 'Verify email', url },
      footnote: 'If you did not create a Tixcraft account, you can ignore this email.',
    }),
    text: `${greeting(name)}\n\nConfirm your email to finish setting up your Tixcraft account. This link works for 30 minutes:\n${url}\n\nIf you did not create a Tixcraft account, ignore this email.`,
  };
}

export function resetPasswordEmail(appUrl: string, token: string, name: string | null): Template {
  const url = `${appUrl}/reset-password?token=${encodeURIComponent(token)}`;
  return {
    subject: 'Reset your Tixcraft password',
    html: layout({
      preheader: 'Use this link to choose a new password.',
      heading: 'Reset your password',
      body: [
        esc(greeting(name)),
        'We received a request to reset your password. The link works for 15 minutes and can be used once. Resetting signs you out on every device.',
      ],
      button: { label: 'Choose a new password', url },
      footnote: 'If you did not ask for this, ignore this email. Your password stays the same.',
    }),
    text: `${greeting(name)}\n\nWe received a request to reset your Tixcraft password. This link works for 15 minutes and can be used once:\n${url}\n\nResetting signs you out on every device. If you did not ask for this, ignore this email.`,
  };
}

export function googleAccountNoticeEmail(appUrl: string): Template {
  const url = `${appUrl}/login`;
  return {
    subject: 'Your Tixcraft account uses Google sign-in',
    html: layout({
      preheader: 'There is no password to reset for this account.',
      heading: 'Sign in with Google',
      body: [
        'Someone asked to reset the password for this email, but this account signs in with Google and has no password.',
        'Choose Continue with Google on the sign-in page.',
      ],
      button: { label: 'Go to sign in', url },
      footnote: 'If you did not ask for this, you can ignore this email.',
    }),
    text: `Someone asked to reset the password for this email, but this Tixcraft account signs in with Google and has no password. Use Continue with Google at ${url}.\n\nIf you did not ask for this, ignore this email.`,
  };
}

function bookingRows(b: BookingMailData): string[] {
  return [
    `<strong>${esc(b.eventName)}</strong><br>${esc(b.venue)}<br>${esc(ist(b.startsAt))}`,
    `${b.tickets} ticket${b.tickets === 1 ? '' : 's'} · ${esc(inr(b.totalMinor))}<br>Reference: ${esc(b.id)}`,
  ];
}
const bookingText = (b: BookingMailData): string =>
  `${b.eventName}\n${b.venue}\n${ist(b.startsAt)}\n${b.tickets} ticket${b.tickets === 1 ? '' : 's'}, ${inr(b.totalMinor)}\nReference: ${b.id}`;

export function bookingConfirmedEmail(appUrl: string, b: BookingMailData): Template {
  const url = `${appUrl}/bookings`;
  return {
    subject: `Booking confirmed: ${b.eventName}`,
    html: layout({
      preheader: `Your ${b.tickets} ticket(s) are reserved.`,
      heading: 'Your booking is confirmed',
      body: bookingRows(b),
      button: { label: 'View my bookings', url },
      footnote: 'Tickets are a reservation. No payment was taken.',
    }),
    text: `Your booking is confirmed.\n\n${bookingText(b)}\n\nView it: ${url}\nTickets are a reservation. No payment was taken.`,
  };
}

export function bookingCancelledEmail(appUrl: string, b: BookingMailData): Template {
  const url = `${appUrl}/events`;
  return {
    subject: `Booking cancelled: ${b.eventName}`,
    html: layout({
      preheader: 'Your seats have been released.',
      heading: 'Your booking was cancelled',
      body: bookingRows(b),
      button: { label: 'Browse events', url },
      footnote: 'The seats were returned to the event.',
    }),
    text: `Your booking was cancelled and the seats were returned.\n\n${bookingText(b)}\n\nBrowse events: ${url}`,
  };
}
