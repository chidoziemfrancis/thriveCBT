import { Injectable } from '@nestjs/common';

import { PrismaService } from '../../../../prisma/prisma.service.js';

@Injectable()
export class StudentDetailRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The match, only if this student is the researcher's own. */
  match(researcherId: string, studentId: string) {
    return this.prisma.assignment.findFirst({
      where: { researcherId, studentId },
      select: {
        assignedAt: true,
        method: true,
        student: {
          select: {
            id: true,
            createdAt: true,
            studentProfile: { select: { name: true } },
            consents: {
              select: { agreedAt: true },
              orderBy: { agreedAt: 'asc' },
              take: 1,
            },
          },
        },
      },
    });
  }

  phq9(studentId: string) {
    return this.prisma.phq9Result.findMany({
      where: { studentId },
      orderBy: { takenAt: 'asc' },
    });
  }

  epqr(studentId: string) {
    return this.prisma.epqrResult.findUnique({ where: { studentId } });
  }

  sessionsDone(studentId: string) {
    return this.prisma.sessionProgress.count({
      where: { studentId, completedAt: { not: null } },
    });
  }

  crisisPlanParts(studentId: string) {
    return this.prisma.crisisPlanProgress
      .findUnique({ where: { studentId }, select: { partsFilled: true } })
      .then((row) => row?.partsFilled ?? 0);
  }
}
