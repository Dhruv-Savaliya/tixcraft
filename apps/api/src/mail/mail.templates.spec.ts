import {
  bookingCancelledEmail,
  bookingConfirmedEmail,
  googleAccountNoticeEmail,
  resetPasswordEmail,
  verifyEmailEmail,
} from './mail.templates';

const APP = 'https://tixcraft-ruby.vercel.app';

describe('email templates', () => {
  it('verification email links to the app verify page and has a plain-text version', () => {
    const m = verifyEmailEmail(APP, 'tok123', 'Dhruv');
    expect(m.html).toContain(`${APP}/verify-email?token=tok123`);
    expect(m.text).toContain(`${APP}/verify-email?token=tok123`);
    expect(m.text).toContain('30 minutes');
    expect(m.subject).toMatch(/verify/i);
  });

  it('reset email links to the reset page and says 15 minutes', () => {
    const m = resetPasswordEmail(APP, 'abc', null);
    expect(m.html).toContain(`${APP}/reset-password?token=abc`);
    expect(m.text).toContain('15 minutes');
  });

  it('escapes user-controlled text in HTML', () => {
    const m = verifyEmailEmail(APP, 't', '<script>alert(1)</script>');
    expect(m.html).not.toContain('<script>');
    expect(m.html).toContain('&lt;script&gt;');
  });

  it('booking emails carry the event, tickets and total', () => {
    const b = {
      id: 'b1',
      eventName: 'Jazz Night',
      venue: 'Hall',
      startsAt: new Date('2026-12-20T13:30:00Z'),
      tickets: 2,
      totalMinor: 100000,
    };
    const ok = bookingConfirmedEmail(APP, b);
    expect(ok.html).toContain('Jazz Night');
    expect(ok.text).toContain('₹1,000');
    expect(ok.html).toContain(`${APP}/bookings`);
    expect(bookingCancelledEmail(APP, b).subject).toMatch(/cancel/i);
  });

  it('google notice explains there is no password to reset', () => {
    expect(googleAccountNoticeEmail(APP).text).toMatch(/google/i);
  });
});
