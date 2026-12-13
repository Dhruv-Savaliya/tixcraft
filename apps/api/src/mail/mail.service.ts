import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AppEnv } from '../config/env';

export interface MailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

const BREVO_URL = 'https://api.brevo.com/v3/smtp/email';
const TIMEOUT_MS = 8000;

/**
 * Sends transactional email through Brevo's REST API (SMTP ports are blocked on Render Free).
 * send() never throws: callers have already committed their data, and a mail outage must not
 * turn a successful registration or booking into an error. It returns whether the provider accepted.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(private readonly config: ConfigService<AppEnv, true>) {}

  async send(message: MailMessage): Promise<boolean> {
    const provider = this.config.get('MAIL_PROVIDER', { infer: true });
    const apiKey = this.config.get('BREVO_API_KEY', { infer: true });
    if (provider !== 'brevo' || !apiKey) {
      return false;
    }
    try {
      const res = await fetch(BREVO_URL, {
        method: 'POST',
        headers: {
          'api-key': apiKey,
          'content-type': 'application/json',
          accept: 'application/json',
        },
        body: JSON.stringify({
          sender: {
            name: this.config.get('MAIL_FROM_NAME', { infer: true }),
            email: this.config.get('MAIL_FROM_EMAIL', { infer: true }),
          },
          to: [{ email: message.to }],
          subject: message.subject,
          htmlContent: message.html,
          textContent: message.text,
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) {
        this.logger.warn(`Brevo rejected an email (HTTP ${res.status})`);
        return false;
      }
      return true;
    } catch (error) {
      this.logger.warn(`Email send failed: ${(error as Error).message}`);
      return false;
    }
  }
}
