import { Injectable } from '@nestjs/common';

import { PushPlatform } from '../../../generated/prisma/client.js';
import type { AuthUser } from '../../../shared/types/auth-user.js';
import type { RegisterPushToken } from '../dto/push-token.dto.js';
import { PushRepository } from '../repositories/push.repository.js';

const DAY_MS = 24 * 60 * 60 * 1000;
/** The app registers each time it opens, so a token unseen this long is a phone no longer used. */
const TOKEN_UNUSED_DAYS = 90;
const SENT_KEPT_DAYS = 30;

const PLATFORM = { ios: PushPlatform.IOS, android: PushPlatform.ANDROID };

@Injectable()
export class PushTokensService {
  constructor(private readonly repository: PushRepository) {}

  async register(
    user: AuthUser,
    { token, platform, timeZone }: RegisterPushToken,
    now = new Date(),
  ): Promise<void> {
    await this.repository.register(user.id, token, PLATFORM[platform], now);
    if (timeZone && user.role === 'student')
      await this.repository.setStudentTimeZone(user.id, timeZone);
  }

  remove(userId: string, token: string): Promise<void> {
    return this.repository.remove(userId, token);
  }

  clearOld(now = new Date()) {
    return this.repository.clearOld(
      new Date(now.getTime() - TOKEN_UNUSED_DAYS * DAY_MS),
      new Date(now.getTime() - SENT_KEPT_DAYS * DAY_MS),
    );
  }
}
