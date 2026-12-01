import { describe, expect, it } from '@jest/globals';

import { openAlerts, toStudentAlerts } from '@/features/researcher/alerts';
import type { CaseloadStudent } from '@/features/researcher/caseload';
import type { ServerAlert } from '@/features/researcher/types/researcher.types';
import { needsYou } from '@/features/researcher/todayLogic';

function student(id: string): CaseloadStudent {
  return {
    id,
    name: id,
    week: 2,
    joinedAt: '2026-11-01T09:00:00.000Z',
    joinedBy: 'invite',
    lastActiveAt: '2026-11-03T09:00:00.000Z',
    phq9: { answers: [], score: 10, item9: 0, at: '2026-11-01T09:00:00.000Z' },
    moods: [],
    sessions: {},
    pastCalls: [],
    messages: [],
  };
}

function alert(id: string, patch: Partial<ServerAlert> = {}): ServerAlert {
  return {
    id,
    kind: 'severe',
    urgent: false,
    studentId: 'kemi',
    studentName: 'Kemi',
    title: 'Severe PHQ-9 score (21)',
    quote: null,
    detail: '21 of 27',
    at: '2026-11-02T09:00:00.000Z',
    status: 'new',
    ...patch,
  };
}

const students = [student('kemi'), student('tolu')];

describe('toStudentAlerts', () => {
  it('joins each server alert to its student, and drops alerts for anyone not in the caseload', () => {
    const joined = toStudentAlerts([alert('a1'), alert('a2', { studentId: 'gone' })], students);
    expect(joined.map((a) => [a.id, a.student.id, a.detail, a.quote])).toEqual([
      ['a1', 'kemi', '21 of 27', undefined],
    ]);
  });

  it('marks alerts from the week-8 PHQ-9, so their link opens the final answers', () => {
    const joined = toStudentAlerts(
      [
        alert('rise', { kind: 'phq9Rise', title: 'Final PHQ-9 went up by 6' }),
        alert('q9', {
          kind: 'question9',
          title: 'Answered question 9 above zero on the final PHQ-9',
        }),
        alert('start', { kind: 'question9', title: 'Answered question 9 above zero' }),
      ],
      students
    );
    expect(joined.map((a) => [a.id, a.final])).toEqual([
      ['rise', true],
      ['q9', true],
      ['start', false],
    ]);
  });
});

describe('openAlerts and needsYou', () => {
  const alerts = toStudentAlerts(
    [
      alert('old', { at: '2026-11-01T09:00:00.000Z' }),
      alert('urgent', { kind: 'question9', urgent: true, studentId: 'tolu' }),
      alert('done', { status: 'handled', urgent: true }),
      alert('seen', { status: 'acknowledged', at: '2026-11-03T09:00:00.000Z' }),
    ],
    students
  );

  it('leave out handled alerts and put urgent ones first, then the newest', () => {
    expect(openAlerts(alerts).map((a) => a.id)).toEqual(['urgent', 'seen', 'old']);
  });

  it('give each student their most serious open alert, with its status', () => {
    expect(needsYou(alerts).map((n) => [n.student.id, n.alertId, n.urgent, n.status])).toEqual([
      ['tolu', 'urgent', true, 'new'],
      ['kemi', 'seen', false, 'acknowledged'],
    ]);
  });
});
