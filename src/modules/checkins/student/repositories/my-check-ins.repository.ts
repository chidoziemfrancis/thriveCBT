import { Injectable } from '@nestjs/common';

import { PrismaService } from '../../../../prisma/prisma.service.js';

@Injectable()
export class MyCheckInsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Bookings that haven't finished yet; a call in progress still counts. */
  upcoming(studentId: string, since: Date) {
    return this.prisma.checkIn
      .findMany({
        where: {
          studentId,
          cancelledAt: null,
          startsAt: { gte: new Date(since.getTime() - 3 * 60 * 60_000) },
        },
        orderBy: { startsAt: 'asc' },
      })
      .then((rows) =>
        rows.filter(
          (r) =>
            r.startsAt.getTime() + r.durationMin * 60_000 > since.getTime(),
        ),
      );
  }

  find(studentId: string, id: string) {
    return this.prisma.checkIn.findFirst({
      where: { id, studentId, cancelledAt: null },
      include: { feedback: { select: { checkInId: true } } },
    });
  }

  /** `note` must already be encrypted. */
  addFeedback(
    checkInId: string,
    data: { rating: number | null; note: string | null; callSeconds: number },
  ) {
    return this.prisma.callFeedback.create({ data: { checkInId, ...data } });
  }
}
