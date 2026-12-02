import { Injectable } from '@nestjs/common';

import type { ResearcherSettings } from '../../../../generated/prisma/client.js';
import {
  DEFAULT_HOURS,
  DEFAULT_TIME_ZONE,
  type ResearcherSettingsDto,
} from '../dto/researcher-settings.dto.js';
import { ResearcherSettingsRepository } from '../repositories/researcher-settings.repository.js';

const toDto = (row: ResearcherSettings | null): ResearcherSettingsDto => ({
  hours:
    (row?.hours as ResearcherSettingsDto['hours'] | undefined) ?? DEFAULT_HOURS,
  notify: {
    messages: row?.notifyMessages ?? true,
    calls: row?.notifyCalls ?? true,
  },
  timeZone: row?.timeZone ?? DEFAULT_TIME_ZONE,
});

@Injectable()
export class ResearcherSettingsService {
  constructor(private readonly repository: ResearcherSettingsRepository) {}

  async get(userId: string): Promise<ResearcherSettingsDto> {
    return toDto(await this.repository.find(userId));
  }

  async save(
    userId: string,
    body: ResearcherSettingsDto,
  ): Promise<ResearcherSettingsDto> {
    return toDto(
      await this.repository.save(userId, {
        hours: body.hours,
        notifyMessages: body.notify.messages,
        notifyCalls: body.notify.calls,
        timeZone: body.timeZone,
      }),
    );
  }

  hours(userId: string): Promise<ResearcherSettingsDto['hours']> {
    return this.get(userId).then((settings) => settings.hours);
  }
}
