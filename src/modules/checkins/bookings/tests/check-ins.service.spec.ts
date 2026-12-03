import { EventEmitter2 } from '@nestjs/event-emitter';
import { FieldCipher } from '../../../../shared/crypto/field-cipher.js';
import type { ResearcherSettingsService } from '../../../researcher/settings/services/researcher-settings.service.js';
import type { CheckInsRepository } from '../repositories/check-ins.repository.js';
import { CheckInsService } from '../services/check-ins.service.js';

// Tuesday 1 December 2026, 08:00 in Lagos (07:00 UTC).
const NOW = new Date('2026-12-01T07:00:00Z');
const lagos = (iso: string) => new Date(`${iso}+01:00`);
const HOURS = [0, 1, 2, 3, 4, 5, 6].map((day) => ({
  on: day >= 1 && day <= 5,
  start: 540,
  end: 1020,
}));

type Row = {
  id: string;
  researcherId: string;
  studentId: string;
  startsAt: Date;
  durationMin: number;
  note: string | null;
  seriesId: string | null;
  cancelledAt: Date | null;
  callNote: {
    checkInId: string;
    attended: boolean;
    minutes: number;
    outcome: string | null;
    note: string | null;
  } | null;
  feedback: { rating: number | null; note: string | null } | null;
  student: { studentProfile: { name: string } | null };
};

function setup() {
  const rows: Row[] = [];
  const repository = {
    match: vi.fn(async (researcherId: string, studentId: string) =>
      researcherId === 'grace' && studentId === 'kemi'
        ? {
            assignedAt: new Date('2026-11-10T09:00:00Z'),
            student: {
              consents: [{ agreedAt: new Date('2026-11-10T09:00:00Z') }],
            },
          }
        : null,
    ),
    overlapping: vi.fn(
      async (
        researcherId: string,
        studentId: string,
        start: Date,
        end: Date,
        exceptId?: string,
      ) =>
        rows.filter(
          (r) =>
            !r.cancelledAt &&
            r.id !== exceptId &&
            (r.researcherId === researcherId || r.studentId === studentId) &&
            r.startsAt < end &&
            r.startsAt.getTime() + r.durationMin * 60_000 > start.getTime(),
        ),
    ),
    createMany: vi.fn(
      async (
        data: Omit<
          Row,
          'id' | 'cancelledAt' | 'callNote' | 'feedback' | 'student'
        >[],
      ) =>
        data.map((d) => {
          const row: Row = {
            ...d,
            note: d.note ?? null,
            seriesId: d.seriesId ?? null,
            id: `c${rows.length}`,
            cancelledAt: null,
            callNote: null,
            feedback: null,
            student: { studentProfile: { name: 'Kemi' } },
          };
          rows.push(row);
          return row;
        }),
    ),
    findForResearcher: vi.fn(
      async (researcherId: string, id: string) =>
        rows.find(
          (r) =>
            r.id === id && r.researcherId === researcherId && !r.cancelledAt,
        ) ?? null,
    ),
    update: vi.fn(async (id: string, data: Partial<Row>) => {
      const row = rows.find((r) => r.id === id)!;
      Object.assign(row, data);
      return row;
    }),
    cancel: vi.fn(async (id: string, now: Date) => {
      rows.find((r) => r.id === id)!.cancelledAt = now;
    }),
    saveNote: vi.fn(
      async (
        checkInId: string,
        data: Omit<NonNullable<Row['callNote']>, 'checkInId'>,
      ) => {
        rows.find((r) => r.id === checkInId)!.callNote = { checkInId, ...data };
      },
    ),
    pastCalls: vi.fn(async (_r: string, studentId: string, before: Date) =>
      rows.filter(
        (r) =>
          r.studentId === studentId && !r.cancelledAt && r.startsAt < before,
      ),
    ),
    forResearcher: vi.fn(async () => rows.filter((r) => !r.cancelledAt)),
  };
  const settings = {
    get: vi.fn(async () => ({
      hours: HOURS,
      notify: { messages: true, calls: true },
      timeZone: 'Africa/Lagos',
    })),
  };
  const cipher = new FieldCipher(Buffer.alloc(32, 2).toString('base64'));
  const service = new CheckInsService(
    repository as unknown as CheckInsRepository,
    settings as unknown as ResearcherSettingsService,
    cipher,

    new EventEmitter2(),
  );
  return { service, rows };
}

const book = (
  startsAt: Date,
  extra: Partial<{ weekly: boolean; durationMin: number; note: string }> = {},
) => ({
  studentId: 'kemi',
  startsAt: startsAt.toISOString(),
  durationMin: 30,
  weekly: false,
  ...extra,
});

describe('CheckInsService.book', () => {
  it('books a call inside the researcher’s hours where they are', async () => {
    const { service } = setup();
    const { items } = await service.book(
      'grace',
      book(lagos('2026-12-02T10:00:00'), { note: 'Weekly chat' }),
      NOW,
    );
    expect(items).toEqual([
      expect.objectContaining({
        studentId: 'kemi',
        studentName: 'Kemi',
        durationMin: 30,
        note: 'Weekly chat',
        weekly: false,
        noted: false,
      }),
    ]);
  });

  it('refuses times outside their hours, on a day off, or that run past the end of the day', async () => {
    const { service } = setup();
    for (const at of [
      '2026-12-02T08:30:00',
      '2026-12-05T10:00:00',
      '2026-12-02T16:45:00',
    ]) {
      await expect(
        service.book('grace', book(lagos(at)), NOW),
      ).rejects.toMatchObject({ code: 'CHECKIN_OUTSIDE_HOURS' });
    }
  });

  it('refuses a time already past, and overlaps with another call', async () => {
    const { service } = setup();
    await expect(
      service.book('grace', book(new Date(NOW.getTime() - 60_000)), NOW),
    ).rejects.toMatchObject({ code: 'CHECKIN_IN_PAST' });
    await service.book('grace', book(lagos('2026-12-02T10:00:00')), NOW);
    await expect(
      service.book('grace', book(lagos('2026-12-02T10:15:00')), NOW),
    ).rejects.toMatchObject({ code: 'CHECKIN_OVERLAP' });
    await expect(
      service.book('grace', book(lagos('2026-12-02T10:30:00')), NOW),
    ).resolves.toBeDefined();
  });

  it('repeats a weekly call until the student’s 8 weeks are over, as one series', async () => {
    const { service } = setup();
    const { items } = await service.book(
      'grace',
      book(lagos('2026-12-02T10:00:00'), { weekly: true }),
      NOW,
    );
    // Started 10 November, so the 8 weeks end on 5 January: 2, 9, 16, 23 and 30 December.
    expect(items.map((i) => i.startsAt.slice(0, 10))).toEqual([
      '2026-12-02',
      '2026-12-09',
      '2026-12-16',
      '2026-12-23',
      '2026-12-30',
    ]);
    expect(items.every((i) => i.weekly)).toBe(true);
  });

  it('only books the researcher’s own students', async () => {
    const { service } = setup();
    await expect(
      service.book('tunde', book(lagos('2026-12-02T10:00:00')), NOW),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});

describe('moving, cancelling and writing up calls', () => {
  it('moves one call, checking the new time but not against itself', async () => {
    const { service } = setup();
    const { items } = await service.book(
      'grace',
      book(lagos('2026-12-02T10:00:00')),
      NOW,
    );
    await expect(
      service.move(
        'grace',
        items[0].id,
        { startsAt: lagos('2026-12-02T10:15:00').toISOString() },
        NOW,
      ),
    ).resolves.toMatchObject({
      startsAt: lagos('2026-12-02T10:15:00').toISOString(),
    });
    await expect(
      service.move('tunde', items[0].id, { note: 'x' }, NOW),
    ).rejects.toMatchObject({ code: 'CHECKIN_NOT_FOUND' });
  });

  it('cancels a call that hasn’t started, keeping the row', async () => {
    const { service, rows } = setup();
    const { items } = await service.book(
      'grace',
      book(lagos('2026-12-02T10:00:00')),
      NOW,
    );
    await service.cancel('grace', items[0].id, NOW);
    expect(rows[0].cancelledAt).toEqual(NOW);
  });

  it('writes up a call only once it has started, with the note encrypted, and shows it in past calls', async () => {
    const { service, rows } = setup();
    const { items } = await service.book(
      'grace',
      book(lagos('2026-12-02T10:00:00')),
      NOW,
    );
    const id = items[0].id;
    const note = {
      attended: true,
      minutes: 25,
      outcome: 'concerns' as const,
      note: 'Struggling with exams',
    };
    await expect(service.note('grace', id, note, NOW)).rejects.toMatchObject({
      code: 'CHECKIN_NOT_OPEN',
    });
    const after = new Date('2026-12-02T10:00:00Z');
    await service.note('grace', id, note, after);
    expect(rows[0].callNote?.note).toMatch(/^v1:/);
    await expect(service.pastCalls('grace', 'kemi', after)).resolves.toEqual({
      items: [
        expect.objectContaining({
          attended: true,
          minutes: 25,
          feedback: null,
          researcherNote: {
            outcome: 'concerns',
            text: 'Struggling with exams',
          },
        }),
      ],
    });
  });
});
