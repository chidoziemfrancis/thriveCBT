import { Injectable } from '@nestjs/common';

import {
  type Alert,
  AlertEventType,
  type Prisma,
} from '../../../generated/prisma/client.js';
import { PrismaService } from '../../../prisma/prisma.service.js';
import type { AlertRequestedEvent } from '../../../events/alert-requested.event.js';

@Injectable()
export class AlertsRepository {
  constructor(private readonly prisma: PrismaService) {}

  researcherFor(studentId: string): Promise<string | null> {
    return this.prisma.assignment
      .findUnique({ where: { studentId }, select: { researcherId: true } })
      .then((row) => row?.researcherId ?? null);
  }

  /** Creates the alert unless the same kind was already raised from the same source. */
  async raise(
    event: AlertRequestedEvent,
    researcherId: string | null,
    now: Date,
  ) {
    const existing = await this.prisma.alert.findUnique({
      where: { kind_sourceId: { kind: event.kind, sourceId: event.sourceId } },
    });
    if (existing) return { alert: existing, created: false };
    const alert = await this.prisma.alert.create({
      data: {
        studentId: event.studentId,
        researcherId,
        kind: event.kind,
        urgent: event.urgent,
        title: event.title,
        quote: event.quote,
        detail: event.detail,
        sourceId: event.sourceId,
        raisedAt: now,
      },
    });
    return { alert, created: true };
  }

  /** Hands alerts raised before the student was matched to their new researcher. */
  async assignWaiting(
    studentId: string,
    researcherId: string,
  ): Promise<Alert[]> {
    const waiting = await this.prisma.alert.findMany({
      where: { studentId, researcherId: null },
    });
    if (waiting.length > 0) {
      await this.prisma.alert.updateMany({
        where: { studentId, researcherId: null },
        data: { researcherId },
      });
    }
    return waiting;
  }

  /** Urgent alerts a researcher has had since before `before` and never opened. */
  async unopenedUrgent(before: Date, since: Date) {
    const rows = await this.prisma.alert.findMany({
      where: {
        urgent: true,
        escalatedAt: null,
        researcherId: { not: null },
        raisedAt: { gte: since },
        events: { none: {} },
      },
      select: {
        id: true,
        researcherId: true,
        raisedAt: true,
        student: { select: { assignment: { select: { assignedAt: true } } } },
      },
    });
    // An alert from before matching only reached the researcher when they were matched.
    return rows.filter((row) => {
      const assignedAt = row.student.assignment?.assignedAt;
      const reached =
        assignedAt && assignedAt > row.raisedAt ? assignedAt : row.raisedAt;
      return reached <= before;
    });
  }

  /** True only for the first caller, so the lead is told once. */
  async markEscalated(id: string, now: Date): Promise<boolean> {
    const { count } = await this.prisma.alert.updateMany({
      where: { id, escalatedAt: null },
      data: { escalatedAt: now },
    });
    return count === 1;
  }

  researcherContact(researcherId: string) {
    return this.prisma.user.findUnique({
      where: { id: researcherId },
      select: { email: true, researcherProfile: { select: { name: true } } },
    });
  }

  private readonly withDetail = {
    student: { select: { studentProfile: { select: { name: true } } } },
    events: { orderBy: { createdAt: 'asc' } },
  } satisfies Prisma.AlertInclude;

  /** The researcher's own alerts, newest first; open means not handled yet. */
  forResearcher(researcherId: string, status: 'open' | 'handled' | 'all') {
    const handled = { events: { some: { type: AlertEventType.HANDLED } } };
    const where: Prisma.AlertWhereInput =
      status === 'open'
        ? { researcherId, NOT: handled }
        : status === 'handled'
          ? { researcherId, ...handled }
          : { researcherId };
    return this.prisma.alert.findMany({
      where,
      include: this.withDetail,
      orderBy: { raisedAt: 'desc' },
    });
  }

  /** One alert, only if it's the researcher's own. */
  findForResearcher(researcherId: string, alertId: string) {
    return this.prisma.alert.findFirst({
      where: { id: alertId, researcherId },
      include: this.withDetail,
    });
  }

  /** `text` must already be encrypted. */
  addEvent(
    alertId: string,
    actorId: string,
    type: AlertEventType,
    text: string | null,
  ) {
    return this.prisma.alertEvent.create({
      data: { alertId, actorId, type, text },
    });
  }
}
