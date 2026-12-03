import { Injectable } from '@nestjs/common';

import {
  MessageSender,
  Phq9Kind,
  type PushPlatform,
  UserRole,
  UserStatus,
} from '../../../generated/prisma/client.js';
import { PrismaService } from '../../../prisma/prisma.service.js';

/** A notification setting; null means the push always sends. */
export type PushPref = 'sessions' | 'mood' | 'messages' | 'checkIns' | 'calls';

const STUDENT_FIELD = {
  sessions: 'notifySessions',
  mood: 'notifyMood',
  messages: 'notifyMessages',
  checkIns: 'notifyCheckIns',
} as const;

const RESEARCHER_FIELD = {
  messages: 'notifyMessages',
  calls: 'notifyCalls',
} as const;

@Injectable()
export class PushRepository {
  constructor(private readonly prisma: PrismaService) {}

  register(userId: string, token: string, platform: PushPlatform, now: Date) {
    return this.prisma.pushToken.upsert({
      where: { token },
      create: { token, userId, platform, lastSeenAt: now },
      update: { userId, platform, lastSeenAt: now },
    });
  }

  async setStudentTimeZone(userId: string, timeZone: string) {
    await this.prisma.studentProfile.updateMany({
      where: { userId },
      data: { timeZone },
    });
  }

  async remove(userId: string, token: string) {
    await this.prisma.pushToken.deleteMany({ where: { token, userId } });
  }

  async removeAllFor(userId: string) {
    await this.prisma.pushToken.deleteMany({ where: { userId } });
  }

  async removeTokens(tokens: string[]) {
    await this.prisma.pushToken.deleteMany({
      where: { token: { in: tokens } },
    });
  }

  /** Tokens of active accounts only, so a withdrawn or suspended account gets nothing. */
  async tokensFor(userIds: string[]): Promise<string[]> {
    const rows = await this.prisma.pushToken.findMany({
      where: { userId: { in: userIds }, user: { status: UserStatus.ACTIVE } },
      select: { token: true },
    });
    return rows.map((row) => row.token);
  }

  /** The people who haven't switched this notification off. */
  async wanting(userIds: string[], pref: PushPref): Promise<string[]> {
    const off = new Set<string>();
    const studentField = STUDENT_FIELD[pref as keyof typeof STUDENT_FIELD];
    if (studentField) {
      const rows = await this.prisma.studentProfile.findMany({
        where: { userId: { in: userIds }, [studentField]: false },
        select: { userId: true },
      });
      rows.forEach((row) => off.add(row.userId));
    }
    const researcherField =
      RESEARCHER_FIELD[pref as keyof typeof RESEARCHER_FIELD];
    if (researcherField) {
      // No settings row yet means the defaults, which are on.
      const rows = await this.prisma.researcherSettings.findMany({
        where: { userId: { in: userIds }, [researcherField]: false },
        select: { userId: true },
      });
      rows.forEach((row) => off.add(row.userId));
    }
    return userIds.filter((id) => !off.has(id));
  }

  /** True the first time only, so a reminder is never sent twice. */
  async claim(userId: string, key: string, now: Date): Promise<boolean> {
    const { count } = await this.prisma.pushSent.createMany({
      data: [{ userId, key, sentAt: now }],
      skipDuplicates: true,
    });
    return count === 1;
  }

  /** Consented, active students with a phone to remind. */
  studentsToRemind() {
    return this.prisma.user.findMany({
      where: {
        role: UserRole.STUDENT,
        status: UserStatus.ACTIVE,
        pushTokens: { some: {} },
        consents: { some: {} },
      },
      select: {
        id: true,
        studentProfile: {
          select: {
            timeZone: true,
            notifyMood: true,
            moodReminderTime: true,
            notifySessions: true,
          },
        },
        consents: {
          select: { agreedAt: true },
          orderBy: { agreedAt: 'asc' },
          take: 1,
        },
      },
    });
  }

  async lastMoods(studentIds: string[]): Promise<Map<string, Date>> {
    const rows = await this.prisma.moodEntry.groupBy({
      by: ['studentId'],
      where: { studentId: { in: studentIds }, deletedAt: null },
      _max: { at: true },
    });
    return new Map(
      rows.flatMap((row) =>
        row._max.at ? [[row.studentId, row._max.at] as const] : [],
      ),
    );
  }

  async finishedSessions(
    studentIds: string[],
  ): Promise<Map<string, Set<number>>> {
    const rows = await this.prisma.sessionProgress.findMany({
      where: { studentId: { in: studentIds }, completedAt: { not: null } },
      select: { studentId: true, sessionId: true },
    });
    const done = new Map<string, Set<number>>();
    for (const row of rows) {
      const set = done.get(row.studentId) ?? new Set<number>();
      set.add(row.sessionId);
      done.set(row.studentId, set);
    }
    return done;
  }

  /** Unread messages for someone: in one thread when `studentId` is given, else in all of theirs. */
  unreadFor(
    userId: string,
    role: 'student' | 'researcher',
    studentId?: string,
  ) {
    return this.prisma.message.count({
      where:
        role === 'student'
          ? {
              studentId: userId,
              sender: MessageSender.RESEARCHER,
              readAt: null,
            }
          : {
              researcherId: userId,
              sender: MessageSender.STUDENT,
              readAt: null,
              ...(studentId ? { studentId } : {}),
            },
    });
  }

  /** The newest message of each thread active since `since`. */
  async newestMessages(since: Date) {
    const rows = await this.prisma.message.findMany({
      where: { sentAt: { gte: since } },
      orderBy: { sentAt: 'desc' },
      distinct: ['studentId', 'researcherId'],
      select: {
        id: true,
        studentId: true,
        researcherId: true,
        sender: true,
        sentAt: true,
        student: {
          select: {
            status: true,
            assignment: { select: { researcherId: true } },
          },
        },
      },
    });
    // Only threads with the student's current researcher, while they're still in the study.
    return rows.filter(
      (row) =>
        row.student.status === UserStatus.ACTIVE &&
        row.student.assignment?.researcherId === row.researcherId,
    );
  }

  /** Students who finished the last session recently and haven't taken the final PHQ-9. */
  async finalPhq9Due(session: number, since: Date): Promise<string[]> {
    const rows = await this.prisma.sessionProgress.findMany({
      where: {
        sessionId: session,
        completedAt: { gte: since },
        student: {
          status: UserStatus.ACTIVE,
          pushTokens: { some: {} },
          phq9Results: { none: { kind: Phq9Kind.FINAL } },
        },
      },
      select: { studentId: true },
    });
    return rows.map((row) => row.studentId);
  }

  checkInsStarting(after: Date, upTo: Date) {
    return this.prisma.checkIn.findMany({
      where: { cancelledAt: null, startsAt: { gt: after, lte: upTo } },
      select: { id: true, studentId: true, researcherId: true, startsAt: true },
    });
  }

  /** Check-ins that started in this window, with who joined and whether feedback came. */
  callsStarted(after: Date, upTo: Date) {
    return this.prisma.checkIn.findMany({
      where: { cancelledAt: null, startsAt: { gt: after, lte: upTo } },
      select: {
        id: true,
        studentId: true,
        startsAt: true,
        durationMin: true,
        studentJoinedAt: true,
        researcherJoinedAt: true,
        feedback: { select: { checkInId: true } },
      },
    });
  }

  async clearOld(tokensBefore: Date, sentBefore: Date) {
    const [tokens, sent] = await this.prisma.$transaction([
      this.prisma.pushToken.deleteMany({
        where: { lastSeenAt: { lt: tokensBefore } },
      }),
      this.prisma.pushSent.deleteMany({
        where: { sentAt: { lt: sentBefore } },
      }),
    ]);
    return { tokens: tokens.count, sent: sent.count };
  }
}
