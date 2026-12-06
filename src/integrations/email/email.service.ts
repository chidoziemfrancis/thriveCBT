import { Injectable } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';

import { ConfigService } from '../../config/config.service.js';
import { AppError } from '../../shared/errors/app-error.js';
import { EMAIL_ERRORS } from '../../shared/errors/codes/email.errors.js';

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

const SEND_TIMEOUT_MS = 10_000;

@Injectable()
export class EmailService {
  constructor(
    private readonly config: ConfigService,
    private readonly logger: PinoLogger,
  ) {
    logger.setContext(EmailService.name);
  }

  async send(message: EmailMessage): Promise<void> {
    const transport = this.config.get('EMAIL_TRANSPORT');
    if (transport === 'unosend')
      return this.post('Unosend', this.config.get('UNOSEND_API_URL'), {
        key: this.config.get('UNOSEND_API_KEY'),
        body: {
          ...this.envelope(message),
          to: [message.to],
          tracking: { open: false, click: false },
        },
      });
    if (transport === 'sendbyte')
      return this.post('Sendbyte', this.config.get('SENDBYTE_API_URL'), {
        key: this.config.get('SENDBYTE_API_KEY'),
        body: { ...this.envelope(message), to: [message.to] },
      });
    this.logger.info(
      `Email (not sent, local only) to ${message.to}: ${message.subject}\n${message.text}`,
    );
  }

  private envelope(message: EmailMessage) {
    return {
      from: this.config.get('EMAIL_FROM'),
      subject: message.subject,
      text: message.text,
      html: message.html,
    };
  }

  private async post(
    provider: string,
    baseUrl: string,
    { key, body }: { key: string | undefined; body: object },
  ): Promise<void> {
    let status: number | undefined;
    try {
      const response = await fetch(`${baseUrl}/emails`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
      });
      status = response.status;
      if (response.ok) return;
    } catch (cause) {
      this.logger.error({ err: cause }, `${provider} could not be reached`);
      throw new AppError(EMAIL_ERRORS.SEND_FAILED, { cause });
    }
    this.logger.error({ status }, `${provider} refused the email`);
    throw new AppError(EMAIL_ERRORS.SEND_FAILED);
  }
}
