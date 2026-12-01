import { Injectable } from '@nestjs/common';

import { AlertEventType, AlertKind } from '../../../generated/prisma/client.js';
import { EmailService } from '../../../integrations/email/email.service.js';
import { FieldCipher } from '../../../shared/crypto/field-cipher.js';
import { AppError } from '../../../shared/errors/app-error.js';
import { ALERT_ERRORS } from '../../../shared/errors/codes/alerts.errors.js';
import { AccountsService } from '../../users/accounts/services/accounts.service.js';
import type {
  AddAlertEvent,
  AlertDetail,
  AlertDto,
  AlertEventDto,
  AlertList,
  AlertListQuery,
} from '../dto/researcher-alerts.dto.js';
import { AlertsRepository } from '../repositories/alerts.repository.js';

const KIND: Record<AlertKind, AlertDto['kind']> = {
  [AlertKind.QUESTION_9]: 'question9',
  [AlertKind.EPQR_WISH]: 'epqrWish',
  [AlertKind.RISK_WORDS]: 'riskWords',
  [AlertKind.PHQ9_RISE]: 'phq9Rise',
  [AlertKind.SEVERE]: 'severe',
  [AlertKind.INACTIVE]: 'inactive',
};

const EVENT_TO_API: Record<AlertEventType, AlertEventDto['type']> = {
  [AlertEventType.ACKNOWLEDGED]: 'acknowledged',
  [AlertEventType.NOTE]: 'note',
  [AlertEventType.CONTACT_VIEWED]: 'contactViewed',
  [AlertEventType.ESCALATED]: 'escalated',
  [AlertEventType.HANDLED]: 'handled',
};
const EVENT_FROM_API = Object.fromEntries(
  Object.entries(EVENT_TO_API).map(([db, api]) => [api, db]),
) as Record<AlertEventDto['type'], AlertEventType>;

type AlertRow = NonNullable<
  Awaited<ReturnType<AlertsRepository['findForResearcher']>>
>;

/**
 * The researcher's own alerts and what they did about each. Someone else's alert answers
 * ALERT_NOT_FOUND. Notes are about a student's safety, so they're stored encrypted.
 */
@Injectable()
export class ResearcherAlertsService {
  constructor(
    private readonly repository: AlertsRepository,
    private readonly cipher: FieldCipher,
    private readonly email: EmailService,
    private readonly accounts: AccountsService,
  ) {}

  private status(row: AlertRow): AlertDto['status'] {
    if (row.events.some((e) => e.type === AlertEventType.HANDLED))
      return 'handled';
    return row.events.length > 0 ? 'acknowledged' : 'new';
  }

  private toDto(row: AlertRow): AlertDto {
    return {
      id: row.id,
      kind: KIND[row.kind],
      urgent: row.urgent,
      studentId: row.studentId,
      studentName: row.student.studentProfile?.name ?? null,
      title: row.title,
      quote: row.quote,
      detail: row.detail,
      at: row.raisedAt.toISOString(),
      status: this.status(row),
    };
  }

  private toEvent(event: AlertRow['events'][number]): AlertEventDto {
    return {
      id: event.id,
      type: EVENT_TO_API[event.type],
      text: event.text ? this.cipher.decrypt(event.text) : null,
      at: event.createdAt.toISOString(),
    };
  }

  async list(
    researcherId: string,
    { status }: AlertListQuery,
  ): Promise<AlertList> {
    const rows = await this.repository.forResearcher(researcherId, status);
    return { items: rows.map((row) => this.toDto(row)) };
  }

  async get(researcherId: string, alertId: string): Promise<AlertDetail> {
    const row = await this.repository.findForResearcher(researcherId, alertId);
    if (!row) throw new AppError(ALERT_ERRORS.NOT_FOUND);
    return {
      ...this.toDto(row),
      events: row.events.map((e) => this.toEvent(e)),
    };
  }

  // A handled alert is closed: nothing more is added, so its record stays as it was.
  async addEvent(
    researcherId: string,
    alertId: string,
    { type, text }: AddAlertEvent,
  ): Promise<AlertEventDto> {
    const row = await this.repository.findForResearcher(researcherId, alertId);
    if (!row) throw new AppError(ALERT_ERRORS.NOT_FOUND);
    if (this.status(row) === 'handled')
      throw new AppError(ALERT_ERRORS.ALREADY_HANDLED);

    const event = await this.repository.addEvent(
      alertId,
      researcherId,
      EVENT_FROM_API[type],
      text ? this.cipher.encrypt(text) : null,
    );
    if (type === 'escalated') await this.tellLeads(row.urgent);
    return this.toEvent(event);
  }

  // No names, answers or notes in the email; the details stay in the app. A failed email never
  // undoes the escalation, which is already saved.
  private async tellLeads(urgent: boolean) {
    const leads = await this.accounts.leadEmails().catch(() => []);
    for (const to of leads) {
      await this.email
        .send({
          to,
          subject: urgent
            ? 'Urgent: a researcher escalated an alert'
            : 'A researcher escalated an alert',
          text: 'A researcher has escalated a student alert to you in ThriveCBT. Please open the app to see it and their notes.\n\nThis email never includes names, answers or notes, to keep them private.',
        })
        .catch(() => undefined);
    }
  }
}
