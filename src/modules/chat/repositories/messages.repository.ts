import { Injectable } from '@nestjs/common';

import type {
  Message,
  MessageSender,
  Prisma,
} from '../../../generated/prisma/client.js';
import { PrismaService } from '../../../prisma/prisma.service.js';

export type Thread = { studentId: string; researcherId: string };

@Injectable()
export class MessagesRepository {
  constructor(private readonly prisma: PrismaService) {}

  researcherOf(studentId: string) {
    return this.prisma.assignment
      .findUnique({ where: { studentId }, select: { researcherId: true } })
      .then((row) => row?.researcherId ?? null);
  }

  /** The researcher's own students, with their names. */
  caseload(researcherId: string) {
    return this.prisma.assignment.findMany({
      where: { researcherId },
      orderBy: { assignedAt: 'asc' },
      select: {
        studentId: true,
        student: { select: { studentProfile: { select: { name: true } } } },
      },
    });
  }

  isMatched(researcherId: string, studentId: string) {
    return this.prisma.assignment
      .count({ where: { researcherId, studentId } })
      .then((n) => n > 0);
  }

  findById(id: string) {
    return this.prisma.message.findUnique({ where: { id } });
  }

  findInThread(thread: Thread, id: string) {
    return this.prisma.message.findFirst({ where: { ...thread, id } });
  }

  /** Up to `take` messages before `before` (or the newest), newest first. */
  page(thread: Thread, take: number, before?: Message) {
    const older: Prisma.MessageWhereInput | undefined = before && {
      OR: [
        { sentAt: { lt: before.sentAt } },
        { sentAt: before.sentAt, id: { lt: before.id } },
      ],
    };
    return this.prisma.message.findMany({
      where: { ...thread, ...older },
      orderBy: [{ sentAt: 'desc' }, { id: 'desc' }],
      take,
    });
  }

  /** `text` must already be encrypted. */
  create(
    thread: Thread,
    data: { id: string; sender: MessageSender; text: string; flagged: boolean },
    sentAt: Date,
  ) {
    return this.prisma.message.create({ data: { ...thread, ...data, sentAt } });
  }

  /** Marks the other person's messages up to and including `upTo` as read. */
  markRead(thread: Thread, from: MessageSender, upTo: Message, now: Date) {
    return this.prisma.message.updateMany({
      where: {
        ...thread,
        sender: from,
        readAt: null,
        OR: [
          { sentAt: { lt: upTo.sentAt } },
          { sentAt: upTo.sentAt, id: { lte: upTo.id } },
        ],
      },
      data: { readAt: now },
    });
  }

  /** The newest message in each of the researcher's conversations. */
  lastMessages(researcherId: string, studentIds: string[]) {
    return this.prisma.message.findMany({
      where: { researcherId, studentId: { in: studentIds } },
      orderBy: [{ sentAt: 'desc' }, { id: 'desc' }],
      distinct: ['studentId'],
    });
  }

  /** Students' unread messages to the researcher, per student and whether any is flagged. */
  unread(researcherId: string, sender: MessageSender) {
    return this.prisma.message.groupBy({
      by: ['studentId', 'flagged'],
      where: { researcherId, sender, readAt: null },
      _count: { _all: true },
    });
  }

  followUps(researcherId: string) {
    return this.prisma.chatFollowUp
      .findMany({ where: { researcherId }, select: { studentId: true } })
      .then((rows) => new Set(rows.map((r) => r.studentId)));
  }

  async setFollowUp(researcherId: string, studentId: string, on: boolean) {
    if (on) {
      await this.prisma.chatFollowUp.upsert({
        where: { researcherId_studentId: { researcherId, studentId } },
        create: { researcherId, studentId },
        update: {},
      });
    } else {
      await this.prisma.chatFollowUp.deleteMany({
        where: { researcherId, studentId },
      });
    }
  }
}
