import { Injectable } from '@nestjs/common';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';

import {
  ALERT_ESCALATED,
  ALERT_RAISED,
  ALERT_REQUESTED,
  AlertEscalatedEvent,
  AlertRaisedEvent,
  AlertRequestedEvent,
} from '../../../events/alert-requested.event.js';
import {
  STUDENT_ASSIGNED,
  StudentAssignedEvent,
} from '../../../events/student-assigned.event.js';
import { EmailService } from '../../../integrations/email/email.service.js';
import { AccountsService } from '../../users/accounts/services/accounts.service.js';
import { AlertsRepository } from '../repositories/alerts.repository.js';

const URGENT_SUBJECT = 'Urgent: a student needs your attention';
const MINUTE_MS = 60_000;
/** An urgent alert no one has opened in this time goes to the study lead. */
export const ESCALATE_AFTER_MIN = 120;
// Older unopened alerts are left alone, so a long-quiet one doesn't email the lead years later.
const ESCALATE_WITHIN_DAYS = 7;

@Injectable()
export class AlertsService {
  constructor(
    private readonly repository: AlertsRepository,
    private readonly email: EmailService,
    private readonly accounts: AccountsService,
    private readonly events: EventEmitter2,
  ) {}

  // Errors are not suppressed: if the alert can't be saved, the request that raised it fails.
  @OnEvent(ALERT_REQUESTED, { suppressErrors: false })
  async onAlertRequested(
    event: AlertRequestedEvent,
    now = new Date(),
  ): Promise<void> {
    const researcherId = await this.repository.researcherFor(event.studentId);
    const { created } = await this.repository.raise(event, researcherId, now);
    if (created && researcherId)
      this.events.emit(
        ALERT_RAISED,
        new AlertRaisedEvent(researcherId, event.urgent),
      );
    if (created && event.urgent) await this.notifyUrgent(researcherId);
  }

  @OnEvent(STUDENT_ASSIGNED, { suppressErrors: false })
  async onStudentAssigned(event: StudentAssignedEvent): Promise<void> {
    const waiting = await this.repository.assignWaiting(
      event.studentId,
      event.researcherId,
    );
    const urgent = waiting.some((alert) => alert.urgent);
    if (waiting.length > 0)
      this.events.emit(
        ALERT_RAISED,
        new AlertRaisedEvent(event.researcherId, urgent),
      );
    if (urgent) await this.notifyUrgent(event.researcherId);
  }

  /** Run by the reminders job. Returns how many alerts were escalated. */
  async escalateUnopened(now = new Date()): Promise<number> {
    const alerts = await this.repository.unopenedUrgent(
      new Date(now.getTime() - ESCALATE_AFTER_MIN * MINUTE_MS),
      new Date(now.getTime() - ESCALATE_WITHIN_DAYS * 24 * 60 * MINUTE_MS),
    );
    let escalated = 0;
    for (const alert of alerts) {
      if (!alert.researcherId) continue;
      if (!(await this.repository.markEscalated(alert.id, now))) continue;
      escalated += 1;
      this.events.emit(
        ALERT_ESCALATED,
        new AlertEscalatedEvent(alert.researcherId),
      );
      for (const to of await this.accounts.leadEmails()) {
        await this.email
          .send({
            to,
            subject: 'Urgent: an alert hasn’t been opened for 2 hours',
            text: `An urgent student alert in ThriveCBT hasn’t been opened by their researcher for 2 hours. Please check that someone is following it up.\n\nReference: ${alert.id}\n\nThis email never includes names or answers, to keep them private.`,
          })
          .catch(() => undefined);
      }
    }
    return escalated;
  }

  // A failed email is logged by EmailService and never undoes the saved alert.
  private async notifyUrgent(researcherId: string | null): Promise<void> {
    if (researcherId) {
      const researcher = await this.repository.researcherContact(researcherId);
      if (!researcher) return;
      await this.email
        .send({
          to: researcher.email,
          subject: URGENT_SUBJECT,
          text: `Hello ${researcher.researcherProfile?.name ?? 'there'},\n\nOne of your students has an urgent alert in ThriveCBT. Please open the app to see it and follow the safety steps as soon as you can.\n\nThis email never includes names or answers, to keep them private.`,
        })
        .catch(() => undefined);
      return;
    }
    for (const to of await this.accounts.leadEmails()) {
      await this.email
        .send({
          to,
          subject: URGENT_SUBJECT,
          text: 'A student who hasn’t been matched with a researcher yet has an urgent alert in ThriveCBT. Please check it as soon as you can.\n\nThis email never includes names or answers, to keep them private.',
        })
        .catch(() => undefined);
    }
  }
}
