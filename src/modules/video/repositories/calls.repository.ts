import { Injectable } from '@nestjs/common';

import { PrismaService } from '../../../prisma/prisma.service.js';

export type CallSide = 'student' | 'researcher';

@Injectable()
export class CallsRepository {
  constructor(private readonly prisma: PrismaService) {}

  find(id: string) {
    return this.prisma.checkIn.findUnique({
      where: { id },
      select: {
        id: true,
        studentId: true,
        researcherId: true,
        startsAt: true,
        durationMin: true,
        cancelledAt: true,
        studentJoinedAt: true,
        researcherJoinedAt: true,
      },
    });
  }

  /** True the first time this side joins. */
  async markJoined(id: string, side: CallSide, now: Date): Promise<boolean> {
    const field = side === 'student' ? 'studentJoinedAt' : 'researcherJoinedAt';
    const { count } = await this.prisma.checkIn.updateMany({
      where: { id, [field]: null },
      data: { [field]: now },
    });
    return count === 1;
  }
}
