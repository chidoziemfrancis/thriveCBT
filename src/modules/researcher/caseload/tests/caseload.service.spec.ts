import type { CaseloadRepository } from '../repositories/caseload.repository.js';
import { CaseloadService } from '../services/caseload.service.js';

const NOW = new Date('2026-12-01T12:00:00Z');
const day = (n: number) => new Date(NOW.getTime() - n * 86_400_000);

function setup() {
  const repository = {
    students: vi.fn(async () => [
      {
        assignedAt: day(20),
        student: {
          id: 'kemi',
          createdAt: day(30),
          studentProfile: { name: 'Kemi' },
          consents: [{ agreedAt: day(15) }],
        },
      },
      {
        assignedAt: day(2),
        student: {
          id: 'tolu',
          createdAt: day(3),
          studentProfile: null,
          consents: [],
        },
      },
    ]),
    completedSessions: vi.fn(async () => [
      { studentId: 'kemi', _count: { _all: 2 } },
    ]),
    moodsSince: vi.fn(async () => [{ studentId: 'kemi', mood: 3, at: day(1) }]),
    alertCounts: vi.fn(async () => [
      { studentId: 'kemi', urgent: true, _count: { _all: 1 } },
      { studentId: 'kemi', urgent: false, _count: { _all: 2 } },
    ]),
    lastActivity: vi.fn(async () => new Map([['kemi', day(0.5)]])),
  };
  return {
    service: new CaseloadService(repository as unknown as CaseloadRepository),
    repository,
  };
}

describe('CaseloadService', () => {
  it('lists the researcher’s students with week, activity, moods, alerts and sessions', async () => {
    const { service } = setup();
    const { items } = await service.list('r1', NOW);
    expect(items[0]).toEqual({
      id: 'kemi',
      name: 'Kemi',
      studyWeek: 3,
      assignedAt: day(20).toISOString(),
      lastActiveAt: day(0.5).toISOString(),
      moodsThisWeek: [{ mood: 3, at: day(1).toISOString() }],
      openAlerts: { total: 3, urgent: 1 },
      completed: 2,
    });
    expect(items[1]).toMatchObject({
      id: 'tolu',
      name: null,
      studyWeek: 1,
      lastActiveAt: null,
      moodsThisWeek: [],
      openAlerts: { total: 0, urgent: 0 },
      completed: 0,
    });
  });

  it('only asks about the researcher’s own students, from the last 7 days of moods', async () => {
    const { service, repository } = setup();
    await service.list('r1', NOW);
    expect(repository.students).toHaveBeenCalledWith('r1');
    expect(repository.alertCounts).toHaveBeenCalledWith('r1', ['kemi', 'tolu']);
    expect(repository.moodsSince).toHaveBeenCalledWith(
      ['kemi', 'tolu'],
      day(7),
    );
  });

  it('has nothing to show before any student is matched', async () => {
    const { service, repository } = setup();
    repository.students.mockResolvedValueOnce([]);
    await expect(service.list('r1', NOW)).resolves.toEqual({ items: [] });
    expect(repository.completedSessions).not.toHaveBeenCalled();
  });
});
