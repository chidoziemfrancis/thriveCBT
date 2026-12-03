import { Injectable } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';

import { ConfigService } from '../../config/config.service.js';

/** Never names, answers, scores or message text: a lock screen can be seen by anyone. */
export type PushMessage = {
  to: string;
  title: string;
  body: string;
  /** For the app to open the right screen; ids only. */
  data?: Record<string, string>;
  urgent?: boolean;
  /** The number on the app icon; left as it is when not given. */
  badge?: number;
};

type Ticket = { status: 'ok' | 'error'; details?: { error?: string } };

const SEND_TIMEOUT_MS = 10_000;
// Expo takes at most 100 messages per request.
const BATCH = 100;

@Injectable()
export class PushService {
  constructor(
    private readonly config: ConfigService,
    private readonly logger: PinoLogger,
  ) {
    logger.setContext(PushService.name);
  }

  /** Never throws. Returns the tokens Expo says no longer reach a phone. */
  async send(messages: PushMessage[]): Promise<string[]> {
    if (messages.length === 0) return [];
    if (this.config.get('PUSH_TRANSPORT') !== 'expo') {
      for (const m of messages)
        this.logger.info(
          `Push (not sent, local only) to ${m.to}: ${m.title} | ${m.body}${m.badge !== undefined ? ` | badge ${m.badge}` : ''}`,
        );
      return [];
    }
    const dead: string[] = [];
    for (let i = 0; i < messages.length; i += BATCH)
      dead.push(...(await this.sendBatch(messages.slice(i, i + BATCH))));
    return dead;
  }

  private async sendBatch(messages: PushMessage[]): Promise<string[]> {
    const token = this.config.get('EXPO_ACCESS_TOKEN');
    try {
      const response = await fetch(this.config.get('EXPO_PUSH_URL'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(
          messages.map((m) => ({
            to: m.to,
            title: m.title,
            body: m.body,
            data: m.data ?? {},
            sound: 'default',
            priority: m.urgent ? 'high' : 'default',
            ...(m.badge !== undefined ? { badge: m.badge } : {}),
            // The app makes this Android channel so urgent alerts can't be muted with the rest.
            ...(m.urgent ? { channelId: 'urgent' } : {}),
          })),
        ),
        signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
      });
      if (!response.ok) {
        this.logger.error({ status: response.status }, 'Expo refused the push');
        return [];
      }
      const { data } = (await response.json()) as { data?: Ticket[] };
      return (data ?? []).flatMap((ticket, i) =>
        ticket.status === 'error' &&
        ticket.details?.error === 'DeviceNotRegistered'
          ? [messages[i].to]
          : [],
      );
    } catch (cause) {
      this.logger.error({ err: cause }, 'Expo could not be reached');
      return [];
    }
  }
}
