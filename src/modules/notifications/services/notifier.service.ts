import { Injectable } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';

import { PushService } from '../../../integrations/push/push.service.js';
import type { Push } from '../constants/push-texts.js';
import {
  PushRepository,
  type PushPref,
} from '../repositories/push.repository.js';

/** Sends a push to people's phones. Never throws: a failed push never undoes anything. */
@Injectable()
export class NotifierService {
  constructor(
    private readonly repository: PushRepository,
    private readonly push: PushService,
    private readonly logger: PinoLogger,
  ) {
    logger.setContext(NotifierService.name);
  }

  /** `pref` is the setting that can turn it off; leave it out for pushes that always send. */
  async notify(userIds: string[], push: Push, pref?: PushPref): Promise<void> {
    try {
      let ids = [...new Set(userIds)];
      if (pref) ids = await this.repository.wanting(ids, pref);
      if (ids.length === 0) return;
      const tokens = await this.repository.tokensFor(ids);
      const dead = await this.push.send(tokens.map((to) => ({ ...push, to })));
      if (dead.length > 0) await this.repository.removeTokens(dead);
    } catch (err) {
      this.logger.error({ err }, 'Push could not be sent');
    }
  }

  /** Sends once per key, for reminders the jobs look at again and again. */
  async notifyOnce(
    userId: string,
    key: string,
    push: Push,
    pref?: PushPref,
    now = new Date(),
  ): Promise<void> {
    try {
      if (pref && (await this.repository.wanting([userId], pref)).length === 0)
        return;
      if (!(await this.repository.claim(userId, key, now))) return;
    } catch (err) {
      this.logger.error({ err }, 'Push could not be sent');
      return;
    }
    await this.notify([userId], push);
  }
}
