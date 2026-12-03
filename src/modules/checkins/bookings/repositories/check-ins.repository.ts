import { Injectable } from '@nestjs/common';

import type {
  CallOutcome,
  Prisma,
} from '../../../../generated/prisma/client.js';
import { PrismaService } from '../../../../prisma/prisma.service.js';

const withStudent = {
  student: { select: { studentProfile: { select: { name: true } } } },
  callNote: { select: { checkInId: true } },
} satisfies Prisma.CheckInInclude;

@Injectable()
export class CheckInsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The match and when the student's 8 weeks started, only for the researcher's own student. */
  match(researcherId: string, studentId: string) {
    return this.prisma.assignment.findFirst({
      where: { researcherId, studentId },
      select: {
        assignedAt: true,
        student: {
          select: {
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

  /** Bookings that would overlap [start, end) for this researcher or this student. */
  overlapping(
    researcherId: string,
    studentId: string,
    start: Date,
    end: Date,
    exceptId?: string,
  ) {
    return this.prisma.checkIn
      .findMany({
        where: {
          cancelledAt: null,
          OR: [{ researcherId }, { studentId }],
          startsAt: { lt: end },
          ...(exceptId ? { NOT: { id: exceptId } } : {}),
        },
        select: { id: true, startsAt: true, durationMin: true },
      })
      .then((rows) =>
        rows.filter(
          (r) =>
            r.startsAt.getTime() + r.durationMin * 60_000 > start.getTime(),
        ),
      );
  }

  createMany(rows: Prisma.CheckInUncheckedCreateInput[]) {
    return this.prisma.$transaction(
      rows.map((data) =>
        this.prisma.checkIn.create({ data, include: withStudent }),
      ),
    );
  }

  forResearcher(researcherId: string, from: Date, to: Date) {
    return this.prisma.checkIn.findMany({
      where: {
        researcherId,
        cancelledAt: null,
        startsAt: { gte: from, lt: to },
      },
      include: withStudent,
      orderBy: { startsAt: 'asc' },
    });
  }

  findForResearcher(researcherId: string, id: string) {
    return this.prisma.checkIn.findFirst({
      where: { id, researcherId, cancelledAt: null },
      include: withStudent,
    });
  }

  update(id: string, data: { startsAt?: Date; note?: string | null }) {
    return this.prisma.checkIn.update({
      where: { id },
      data,
      include: withStudent,
    });
  }

  cancel(id: string, now: Date) {
    return this.prisma.checkIn.update({
      where: { id },
      data: { cancelledAt: now },
    });
  }

  /** `note` must already be encrypted. */
  saveNote(
    checkInId: string,
    data: {
      attended: boolean;
      minutes: number;
      outcome: CallOutcome | null;
      note: string | null;
    },
  ) {
    return this.prisma.callNote.upsert({
      where: { checkInId },
      update: data,
      create: { checkInId, ...data },
    });
  }

  pastCalls(researcherId: string, studentId: string, before: Date) {
    return this.prisma.checkIn.findMany({
      where: {
        researcherId,
        studentId,
        cancelledAt: null,
        startsAt: { lt: before },
      },
      include: { callNote: true, feedback: true },
      orderBy: { startsAt: 'desc' },
    });
  }
}
