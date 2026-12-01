import type { EmailService } from '../../../integrations/email/email.service.js';
import { FieldCipher } from '../../../shared/crypto/field-cipher.js';
import type { AccountsService } from '../../users/accounts/services/accounts.service.js';
import { addAlertEventSchema } from '../dto/researcher-alerts.dto.js';
import type { AlertsRepository } from '../repositories/alerts.repository.js';
import { ResearcherAlertsService } from '../services/researcher-alerts.service.js';

const RAISED = new Date('2026-12-01T09:00:00Z');

type Event = { id: string; type: string; text: string | null; createdAt: Date };

function setup() {
  const events: Event[] = [];
  const alert = () => ({
    id: 'a1',
    studentId: 'kemi',
    researcherId: 'grace',
    kind: 'QUESTION_9',
    urgent: true,
    title: 'Answered question 9 above zero',
    quote: 'Thoughts that you would be better off dead',
    detail: 'Answer: Several days',
    raisedAt: RAISED,
    student: { studentProfile: { name: 'Kemi' } },
    events: [...events],
  });
  const repository = {
    forResearcher: vi.fn(async () => [alert()]),
    findForResearcher: vi.fn(async (researcherId: string, id: string) =>
      researcherId === 'grace' && id === 'a1' ? alert() : null,
    ),
    addEvent: vi.fn(
      async (
        _alertId: string,
        _actor: string,
        type: string,
        text: string | null,
      ) => {
        const event = {
          id: `e${events.length}`,
          type,
          text,
          createdAt: new Date(),
        };
        events.push(event);
        return event;
      },
    ),
  };
  const cipher = new FieldCipher(Buffer.alloc(32, 8).toString('base64'));
  const email = {
    send: vi.fn(
      async (_m: { to: string; subject: string; text: string }) => undefined,
    ),
  };
  const accounts = { leadEmails: vi.fn(async () => ['lead@thrivecbt.test']) };
  const service = new ResearcherAlertsService(
    repository as unknown as AlertsRepository,
    cipher,
    email as unknown as EmailService,
    accounts as unknown as AccountsService,
  );
  return { service, events, email };
}

describe('ResearcherAlertsService', () => {
  it('lists the researcher’s alerts with the student’s name and status', async () => {
    const { service } = setup();
    await expect(service.list('grace', { status: 'open' })).resolves.toEqual({
      items: [
        {
          id: 'a1',
          kind: 'question9',
          urgent: true,
          studentId: 'kemi',
          studentName: 'Kemi',
          title: 'Answered question 9 above zero',
          quote: 'Thoughts that you would be better off dead',
          detail: 'Answer: Several days',
          at: RAISED.toISOString(),
          status: 'new',
        },
      ],
    });
  });

  it('records what was done, with notes stored encrypted, until it’s handled', async () => {
    const { service, events } = setup();
    await service.addEvent('grace', 'a1', { type: 'acknowledged' });
    await expect(
      service.addEvent('grace', 'a1', {
        type: 'note',
        text: 'Called Kemi, she is safe tonight',
      }),
    ).resolves.toMatchObject({
      type: 'note',
      text: 'Called Kemi, she is safe tonight',
    });
    expect(events[1].text).toMatch(/^v1:/);
    expect(events[1].text).not.toContain('safe tonight');
    await expect(service.get('grace', 'a1')).resolves.toMatchObject({
      status: 'acknowledged',
    });

    await service.addEvent('grace', 'a1', {
      type: 'handled',
      text: 'Safety plan agreed',
    });
    await expect(service.get('grace', 'a1')).resolves.toMatchObject({
      status: 'handled',
    });
    await expect(
      service.addEvent('grace', 'a1', { type: 'note', text: 'late' }),
    ).rejects.toMatchObject({
      code: 'ALERT_ALREADY_HANDLED',
    });
  });

  it('tells the study lead when an alert is escalated, without any details', async () => {
    const { service, email } = setup();
    await service.addEvent('grace', 'a1', {
      type: 'escalated',
      text: 'Worried about tonight',
    });
    expect(email.send).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'lead@thrivecbt.test',
        subject: 'Urgent: a researcher escalated an alert',
      }),
    );
    expect(JSON.stringify(email.send.mock.calls)).not.toMatch(
      /Kemi|tonight|question/i,
    );
  });

  it('keeps the escalation even if the email fails', async () => {
    const { service, email, events } = setup();
    email.send.mockRejectedValueOnce(new Error('Unosend down'));
    await expect(
      service.addEvent('grace', 'a1', { type: 'escalated' }),
    ).resolves.toMatchObject({
      type: 'escalated',
    });
    expect(events).toHaveLength(1);
  });

  it('answers ALERT_NOT_FOUND for someone else’s alert', async () => {
    const { service } = setup();
    await expect(service.get('tunde', 'a1')).rejects.toMatchObject({
      code: 'ALERT_NOT_FOUND',
    });
    await expect(
      service.addEvent('tunde', 'a1', { type: 'handled' }),
    ).rejects.toMatchObject({
      code: 'ALERT_NOT_FOUND',
    });
  });

  it('only takes the five kinds of event', () => {
    expect(addAlertEventSchema.safeParse({ type: 'deleted' }).success).toBe(
      false,
    );
  });
});
