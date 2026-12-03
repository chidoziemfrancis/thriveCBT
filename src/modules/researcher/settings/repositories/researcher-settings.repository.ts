import { Injectable } from '@nestjs/common';

import type {
  Prisma,
  ResearcherSettings,
} from '../../../../generated/prisma/client.js';
import { PrismaService } from '../../../../prisma/prisma.service.js';

@Injectable()
export class ResearcherSettingsRepository {
  constructor(private readonly prisma: PrismaService) {}

  find(userId: string): Promise<ResearcherSettings | null> {
    return this.prisma.researcherSettings.findUnique({ where: { userId } });
  }

  save(
    userId: string,
    data: {
      hours: Prisma.InputJsonValue;
      notifyMessages: boolean;
      notifyCalls: boolean;
      timeZone: string;
    },
  ): Promise<ResearcherSettings> {
    return this.prisma.researcherSettings.upsert({
      where: { userId },
      update: data,
      create: { userId, ...data },
    });
  }
}
