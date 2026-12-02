import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const mockGet = jest.fn<(url: string, config?: unknown) => Promise<{ data: unknown }>>();
const mockPost = jest.fn<(url: string, body: unknown) => Promise<{ data: unknown }>>();
jest.mock('@/lib/axios', () => ({
  api: {
    get: (url: string, config?: unknown) => mockGet(url, config),
    post: (url: string, body: unknown) => mockPost(url, body),
  },
}));

import { researcherService } from '@/features/researcher/api/researcher.service';
import { toCaseloadStudent } from '@/features/researcher/utils/toCaseloadStudent';
import { ApiError } from '@/lib/api-error';

const summary = {
  id: 'kemi',
  name: 'Kemi',
  studyWeek: 3,
  startedAt: '2026-11-15T09:00:00.000Z',
  assignedAt: '2026-11-15T10:00:00.000Z',
  method: 'invite' as const,
  lastActiveAt: '2026-12-01T08:00:00.000Z',
  sessionsDone: 1,
  phq9: { baseline: null, final: null, change: null },
};
const phq9 = {
  baseline: {
    score: 13,
    band: 'Moderate' as const,
    takenAt: '2026-11-15T09:30:00.000Z',
    answers: [2, 2, 2, 2, 2, 1, 1, 1, 0],
  },
  final: null,
};

beforeEach(() => {
  mockGet.mockReset();
  mockPost.mockReset();
});

describe('toCaseloadStudent', () => {
  it('turns the server’s data into the student the researcher screens use', () => {
    const student = toCaseloadStudent({
      summary,
      phq9,
      epqr: null,
      moods: [
        {
          id: 'm1',
          mood: 3,
          note: 'Good day',
          at: '2026-12-01T07:00:00.000Z',
          updatedAt: 'x',
          deletedAt: null,
        },
      ],
      sessions: [
        {
          sessionId: 1,
          done: ['intro'],
          answers: { q1: 2 },
          completedAt: '2026-11-20T09:00:00.000Z',
          updatedAt: 'x',
        },
      ],
      calls: [],
    });
    expect(student).toEqual({
      id: 'kemi',
      name: 'Kemi',
      week: 3,
      joinedAt: summary.assignedAt,
      joinedBy: 'invite',
      lastActiveAt: summary.lastActiveAt,
      phq9: { answers: phq9.baseline.answers, score: 13, item9: 0, at: phq9.baseline.takenAt },
      moods: [{ id: 'm1', mood: 3, note: 'Good day', at: '2026-12-01T07:00:00.000Z' }],
      sessions: {
        1: { done: ['intro'], answers: { q1: 2 }, completedAt: '2026-11-20T09:00:00.000Z' },
      },
      pastCalls: [],
      messages: [],
    });
    expect('journal' in student).toBe(false);
  });

  it('falls back sensibly for a student with no name or activity yet', () => {
    const student = toCaseloadStudent({
      summary: { ...summary, name: null, lastActiveAt: null },
      phq9: { baseline: null, final: null },
      epqr: null,
      moods: [],
      sessions: [],
      calls: [],
    });
    expect(student).toMatchObject({
      name: 'Student',
      lastActiveAt: summary.assignedAt,
      phq9: { score: 0 },
    });
  });
});

describe('researcherService', () => {
  it('treats an EPQ-R that isn’t taken yet as nothing, not an error', async () => {
    mockGet.mockRejectedValueOnce(new ApiError('NOT_FOUND', 'Not found', 404));
    await expect(researcherService.getEpqr('kemi')).resolves.toBeNull();
    mockGet.mockRejectedValueOnce(new ApiError('NETWORK_ERROR', 'offline'));
    await expect(researcherService.getEpqr('kemi')).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
    });
  });

  it('asks for the emergency contact only through its own recorded route', async () => {
    mockGet.mockResolvedValue({ data: { name: 'Ngozi', relationship: 'Aunt', phone: '0803' } });
    await expect(researcherService.getEmergencyContact('kemi')).resolves.toMatchObject({
      name: 'Ngozi',
    });
    expect(mockGet).toHaveBeenCalledWith('/researcher/students/kemi/emergency-contact', undefined);
  });

  it('loads every alert, open and handled, and saves what was done to the alert', async () => {
    mockGet.mockResolvedValue({ data: { items: [] } });
    mockPost.mockResolvedValue({ data: { id: 'e1' } });
    await researcherService.listAlerts();
    expect(mockGet).toHaveBeenCalledWith('/researcher/alerts', { params: { status: 'all' } });
    await researcherService.addAlertEvent('a1', { type: 'note', text: 'Called her' });
    expect(mockPost).toHaveBeenCalledWith('/researcher/alerts/a1/events', {
      type: 'note',
      text: 'Called her',
    });
  });

  it('reads a student’s parts at their own routes', async () => {
    mockGet.mockResolvedValue({ data: { items: [] } });
    await researcherService.getMoods('a/b');
    expect(mockGet).toHaveBeenCalledWith('/researcher/students/a%2Fb/moods', undefined);
  });
});
