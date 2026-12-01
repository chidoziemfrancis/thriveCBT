import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';

import { AlertKind } from '../../../../generated/prisma/client.js';
import {
  ALERT_REQUESTED,
  AlertRequestedEvent,
} from '../../../../events/alert-requested.event.js';
import { CaseloadRepository } from '../../caseload/repositories/caseload.repository.js';

export const INACTIVE_DAYS = 5;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Finds matched students who haven't opened the app or saved anything for 5 days and raises a
 * gentle (not urgent) alert for their researcher. One alert per quiet spell: the alert's source
 * is the student and the moment they were last active, so running this again the next day raises
 * nothing new until they come back and go quiet again. Run daily by the jobs in B6.
 */
@Injectable()
export class InactivityService {
  constructor(
    private readonly caseload: CaseloadRepository,
    private readonly events: EventEmitter2,
  ) {}

  async raiseInactiveAlerts(now = new Date()): Promise<number> {
    const matched = await this.caseload.matchedStudents();
    if (matched.length === 0) return 0;
    const activity = await this.caseload.lastActivity(
      matched.map((m) => m.studentId),
    );
    let raised = 0;
    for (const { studentId, assignedAt } of matched) {
      const last = activity.get(studentId) ?? assignedAt;
      const days = Math.floor((now.getTime() - last.getTime()) / DAY_MS);
      if (days < INACTIVE_DAYS) continue;
      await this.events.emitAsync(
        ALERT_REQUESTED,
        new AlertRequestedEvent(
          studentId,
          AlertKind.INACTIVE,
          false,
          `No activity for ${INACTIVE_DAYS} days`,
          `${studentId}:${last.toISOString()}`,
          undefined,
          `Last active ${last.toISOString().slice(0, 10)}`,
        ),
      );
      raised += 1;
    }
    return raised;
  }
}
