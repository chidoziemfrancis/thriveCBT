import type { PlannedActivitiesService } from '../../../activities/services/planned-activities.service.js';
import type { PositiveEntriesService } from '../../../beliefs/services/positive-entries.service.js';
import type { StressLogService } from '../../../coping/stress-log/services/stress-log.service.js';
import type { ToolkitService } from '../../../coping/toolkit/services/toolkit.service.js';
import type { MoodService } from '../../../mood/services/mood.service.js';
import type { SessionsService } from '../../../sessions/services/sessions.service.js';
import type { ThoughtRecordsService } from '../../../thoughts/services/thought-records.service.js';
import type { AuditService } from '../../../audit/services/audit.service.js';
import type { EmergencyContactService } from '../../../wellbeing/emergency-contact/services/emergency-contact.service.js';
import type { WellPlanService } from '../../../wellbeing/well-plan/services/well-plan.service.js';
import type { CaseloadRepository } from '../../caseload/repositories/caseload.repository.js';
import type { StudentDetailRepository } from '../repositories/student-detail.repository.js';
import { StudentDetailService } from '../services/student-detail.service.js';

const NOW = new Date('2026-12-01T12:00:00Z');
const day = (n: number) => new Date(NOW.getTime() - n * 86_400_000);
const list = <T>(items: T[]) =>
  vi.fn(async () => ({ items, serverTime: NOW.toISOString() }));
const meta = (deletedAt: string | null = null) => ({
  id: 'x',
  updatedAt: NOW.toISOString(),
  deletedAt,
});

function setup(
  contactItems: unknown[] = [
    {
      name: 'Ngozi Eze',
      relationship: 'Aunt',
      phone: '0803 555 0101',
      updatedAt: NOW.toISOString(),
      deletedAt: null,
    },
  ],
) {
  const repository = {
    match: vi.fn(async (researcherId: string, studentId: string) =>
      researcherId === 'grace' && studentId === 'kemi'
        ? {
            assignedAt: day(20),
            method: 'INVITE',
            student: {
              id: 'kemi',
              createdAt: day(30),
              studentProfile: { name: 'Kemi' },
              consents: [{ agreedAt: day(15) }],
            },
          }
        : null,
    ),
    phq9: vi.fn(async () => [
      {
        kind: 'BASELINE',
        score: 14,
        answers: [2, 2, 2, 2, 2, 1, 1, 1, 1],
        takenAt: day(15),
      },
      {
        kind: 'FINAL',
        score: 6,
        answers: [1, 1, 1, 1, 1, 1, 0, 0, 0],
        takenAt: day(1),
      },
    ]),
    epqr: vi.fn(async () => ({
      answers: Array(100).fill(false),
      psychoticism: 19,
      extraversion: 3,
      neuroticism: 0,
      lie: 15,
      wishedDead: false,
      takenAt: day(15),
    })),
    sessionsDone: vi.fn(async () => 3),
    crisisPlanParts: vi.fn(async () => 4),
  };
  const caseload = {
    lastActivity: vi.fn(async () => new Map([['kemi', day(1)]])),
  };
  const moods = {
    list: list([
      { ...meta(), mood: 3 },
      { ...meta(NOW.toISOString()), mood: 0 },
    ]),
  };
  const toolkit = {
    listItems: list([
      { ...meta(), cardId: 'box' },
      { ...meta(NOW.toISOString()), cardId: 'walk' },
    ]),
    listUses: list([
      { ...meta(), cardId: 'box', helped: 2, at: NOW.toISOString() },
    ]),
  };
  const stress = {
    list: list([
      {
        ...meta(),
        situation: 'Exam',
        level: 70,
        helped: null,
        at: NOW.toISOString(),
      },
    ]),
  };
  const wellPlan = {
    list: list([
      { note: 'Hold on', updatedAt: NOW.toISOString(), deletedAt: null },
    ]),
  };
  const contacts = { list: list(contactItems) };
  const audit = { record: vi.fn(async (_entry: object) => undefined) };
  const service = new StudentDetailService(
    repository as unknown as StudentDetailRepository,
    caseload as unknown as CaseloadRepository,
    { list: list([]) } as unknown as SessionsService,
    moods as unknown as MoodService,
    { list: list([]) } as unknown as ThoughtRecordsService,
    { list: list([]) } as unknown as PositiveEntriesService,
    { list: list([]) } as unknown as PlannedActivitiesService,
    toolkit as unknown as ToolkitService,
    stress as unknown as StressLogService,
    wellPlan as unknown as WellPlanService,
    contacts as unknown as EmergencyContactService,
    audit as unknown as AuditService,
  );
  return { service, repository, moods, audit };
}

describe('StudentDetailService', () => {
  it('summarises a researcher’s own student, with how the PHQ-9 changed', async () => {
    const { service } = setup();
    await expect(service.summary('grace', 'kemi', NOW)).resolves.toEqual({
      id: 'kemi',
      name: 'Kemi',
      studyWeek: 3,
      startedAt: day(15).toISOString(),
      assignedAt: day(20).toISOString(),
      method: 'invite',
      lastActiveAt: day(1).toISOString(),
      sessionsDone: 3,
      phq9: {
        baseline: {
          score: 14,
          band: 'Moderate',
          takenAt: day(15).toISOString(),
        },
        final: { score: 6, band: 'Mild', takenAt: day(1).toISOString() },
        change: -8,
      },
    });
  });

  it('answers NOT_FOUND for another researcher’s student, without reading their data', async () => {
    const { service, moods } = setup();
    for (const call of [
      () => service.summary('tunde', 'kemi'),
      () => service.moods('tunde', 'kemi'),
      () => service.coping('grace', 'someone-else'),
    ]) {
      await expect(call()).rejects.toMatchObject({ code: 'NOT_FOUND' });
    }
    expect(moods.list).not.toHaveBeenCalled();
  });

  it('gives both PHQ-9s with every answer, and the EPQ-R with its scores', async () => {
    const { service } = setup();
    await expect(service.phq9('grace', 'kemi')).resolves.toMatchObject({
      baseline: { score: 14, answers: [2, 2, 2, 2, 2, 1, 1, 1, 1] },
      final: { score: 6 },
    });
    await expect(service.epqr('grace', 'kemi')).resolves.toMatchObject({
      scores: { P: 19, E: 3, N: 0, L: 15 },
      wishedDead: false,
    });
  });

  it('leaves out anything the student deleted', async () => {
    const { service } = setup();
    await expect(service.moods('grace', 'kemi')).resolves.toMatchObject({
      items: [{ mood: 3 }],
    });
    await expect(service.coping('grace', 'kemi')).resolves.toMatchObject({
      toolkit: ['box'],
      crisisPlanParts: 4,
    });
  });

  it('gives the staying-well plan without sync details', async () => {
    const { service } = setup();
    await expect(service.wellPlan('grace', 'kemi')).resolves.toEqual({
      plan: { note: 'Hold on' },
    });
  });

  it('shows the emergency contact and records who looked, and when', async () => {
    const { service, audit } = setup();
    await expect(
      service.emergencyContact('grace', 'kemi', 'req-1'),
    ).resolves.toEqual({
      name: 'Ngozi Eze',
      relationship: 'Aunt',
      phone: '0803 555 0101',
    });
    expect(audit.record).toHaveBeenCalledWith({
      actorId: 'grace',
      action: 'emergency_contact.viewed',
      targetType: 'student',
      targetId: 'kemi',
      requestId: 'req-1',
      metadata: { found: true },
    });
  });

  it('records a look even when there is no contact, then says not found', async () => {
    const { service, audit } = setup([]);
    await expect(
      service.emergencyContact('grace', 'kemi'),
    ).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ metadata: { found: false } }),
    );
  });

  it('never shows the contact if the look can’t be recorded', async () => {
    const { service, audit } = setup();
    audit.record.mockRejectedValueOnce(new Error('db down'));
    await expect(service.emergencyContact('grace', 'kemi')).rejects.toThrow(
      'db down',
    );
  });

  it('records nothing for another researcher’s student', async () => {
    const { service, audit } = setup();
    await expect(
      service.emergencyContact('tunde', 'kemi'),
    ).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    expect(audit.record).not.toHaveBeenCalled();
  });

  it('has no way to read the journal', () => {
    expect('journal' in StudentDetailService.prototype).toBe(false);
  });
});
