import { Injectable } from '@nestjs/common';

import { AlertEventType } from '../../../../generated/prisma/client.js';
import { PrismaService } from '../../../../prisma/prisma.service.js';

export type ActivityRow = {
  studentId: string;
  _max: Record<string, Date | null>;
};

/** Tables a student writes to, and the column that says when the server last saved a change. */
const ACTIVITY = [
  'sessionProgress',
  'moodEntry',
  'journalEntry',
  'thoughtRecord',
  'positiveEntry',
  'plannedActivity',
  'toolUse',
  'stressEntry',
  'homeworkTick',
] as const;

@Injectable()
export class CaseloadRepository {
  constructor(private readonly prisma: PrismaService) {}

  students(researcherId: string) {
    return this.prisma.assignment.findMany({
      where: { researcherId },
      orderBy: { assignedAt: 'asc' },
      select: {
        assignedAt: true,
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

  completedSessions(studentIds: string[]) {
    return this.prisma.sessionProgress.groupBy({
      by: ['studentId'],
      where: { studentId: { in: studentIds }, completedAt: { not: null } },
      _count: { _all: true },
    });
  }

  moodsSince(studentIds: string[], since: Date) {
    return this.prisma.moodEntry.findMany({
      where: {
        studentId: { in: studentIds },
        deletedAt: null,
        at: { gte: since },
      },
      select: { studentId: true, mood: true, at: true },
      orderBy: { at: 'asc' },
    });
  }

  alertCounts(researcherId: string, studentIds: string[]) {
    return this.prisma.alert.groupBy({
      by: ['studentId', 'urgent'],
      // Open means not handled yet.
      where: {
        researcherId,
        studentId: { in: studentIds },
        NOT: { events: { some: { type: AlertEventType.HANDLED } } },
      },
      _count: { _all: true },
    });
  }

  /**
   * The latest sign-in or token refresh (the app refreshes on every open) and the latest saved
   * change in any of the student's tables, per student.
   */
  async lastActivity(studentIds: string[]): Promise<Map<string, Date>> {
    const where = { studentId: { in: studentIds } };
    const [logins, ...tables] = await Promise.all([
      this.prisma.refreshToken.groupBy({
        by: ['userId'],
        where: { userId: { in: studentIds } },
        _max: { createdAt: true },
      }),
      ...ACTIVITY.map((table) =>
        // Every table in ACTIVITY has studentId and syncedAt.
        (
          this.prisma[table] as unknown as {
            groupBy: (
              args: object,
            ) => Promise<
              { studentId: string; _max: { syncedAt: Date | null } }[]
            >;
          }
        ).groupBy({ by: ['studentId'], where, _max: { syncedAt: true } }),
      ),
    ]);
    const latest = new Map<string, Date>();
    const consider = (id: string, at: Date | null | undefined) => {
      if (at && (!latest.has(id) || at > latest.get(id)!)) latest.set(id, at);
    };
    logins.forEach((row) => consider(row.userId, row._max.createdAt));
    tables.flat().forEach((row) => consider(row.studentId, row._max.syncedAt));
    return latest;
  }

  /** Every student who has a researcher, with when they were matched. */
  matchedStudents() {
    return this.prisma.assignment.findMany({
      select: { studentId: true, assignedAt: true },
    });
  }
}
