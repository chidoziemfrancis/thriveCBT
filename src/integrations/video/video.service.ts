import { Injectable } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';

import { ConfigService } from '../../config/config.service.js';
import { AppError } from '../../shared/errors/app-error.js';
import { VIDEO_ERRORS } from '../../shared/errors/codes/video.errors.js';

export type VideoJoin = {
  room: string;
  userId: string;
  /** The researcher runs the room. */
  owner: boolean;
  notBefore: Date;
  expiresAt: Date;
};

const TIMEOUT_MS = 10_000;
const unix = (at: Date) => Math.floor(at.getTime() / 1000);

/** Daily.co rooms and join tokens. Calls are never recorded: recording stays off. */
@Injectable()
export class VideoService {
  constructor(
    private readonly config: ConfigService,
    private readonly logger: PinoLogger,
  ) {
    logger.setContext(VideoService.name);
  }

  async join(join: VideoJoin): Promise<{ roomUrl: string; token: string }> {
    if (this.config.get('VIDEO_TRANSPORT') !== 'daily') {
      this.logger.info(`Video room (local only): ${join.room}`);
      return {
        roomUrl: `https://local.invalid/${join.room}`,
        token: `local-${join.userId}`,
      };
    }
    const roomUrl = await this.ensureRoom(join);
    const { token } = await this.call<{ token: string }>(
      'POST',
      '/meeting-tokens',
      {
        properties: {
          room_name: join.room,
          user_id: join.userId,
          is_owner: join.owner,
          nbf: unix(join.notBefore),
          exp: unix(join.expiresAt),
          eject_at_token_exp: true,
        },
      },
    );
    return { roomUrl, token };
  }

  // Names never go to Daily: the room is named after the check-in id.
  private async ensureRoom(join: VideoJoin): Promise<string> {
    const created = await this.call<{ url: string }>(
      'POST',
      '/rooms',
      {
        name: join.room,
        privacy: 'private',
        properties: {
          nbf: unix(join.notBefore),
          exp: unix(join.expiresAt),
          eject_at_room_exp: true,
          max_participants: 2,
          enable_chat: false,
          enable_screenshare: false,
        },
      },
      true,
    );
    if (created) return created.url;
    return (await this.call<{ url: string }>('GET', `/rooms/${join.room}`)).url;
  }

  /** With `allowExisting`, a room that already exists gives null instead of an error. */
  private async call<T>(
    method: 'GET' | 'POST',
    path: string,
    body?: unknown,
    allowExisting = false,
  ): Promise<T> {
    const init: RequestInit = {
      method,
      headers: {
        Authorization: `Bearer ${this.config.get('DAILY_API_KEY')}`,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    };
    if (body) init.body = JSON.stringify(body);
    let response: Response;
    try {
      response = await fetch(
        `${this.config.get('DAILY_API_URL')}${path}`,
        init,
      );
    } catch (cause) {
      this.logger.error({ err: cause }, 'Daily could not be reached');
      throw new AppError(VIDEO_ERRORS.UNAVAILABLE, { cause });
    }
    if (response.ok) return (await response.json()) as T;
    const text = await response.text().catch(() => '');
    if (
      allowExisting &&
      response.status === 400 &&
      text.includes('already exists')
    )
      return null as T;
    this.logger.error(
      { status: response.status, path },
      'Daily refused the request',
    );
    throw new AppError(VIDEO_ERRORS.UNAVAILABLE);
  }
}
