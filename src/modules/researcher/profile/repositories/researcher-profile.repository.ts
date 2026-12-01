import { Injectable } from '@nestjs/common';

import type { ResearcherProfile } from '../../../../generated/prisma/client.js';
import { PrismaService } from '../../../../prisma/prisma.service.js';
import type { UpdateResearcherProfile } from '../dto/researcher-profile.dto.js';

@Injectable()
export class ResearcherProfileRepository {
  constructor(private readonly prisma: PrismaService) {}

  find(userId: string): Promise<ResearcherProfile | null> {
    return this.prisma.researcherProfile.findUnique({ where: { userId } });
  }

  update(
    userId: string,
    data: UpdateResearcherProfile,
  ): Promise<ResearcherProfile> {
    return this.prisma.researcherProfile.update({ where: { userId }, data });
  }
}
