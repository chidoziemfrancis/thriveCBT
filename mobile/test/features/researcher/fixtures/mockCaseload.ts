// Demo students the researcher side ran on before B5; kept only to test its logic.
import type { Assignment } from '@/features/assignment';
import type { MoodEntry } from '@/features/mood/utils/moodLog';
import type { StepAnswer } from '@/features/sessions/content/types';
import type { SessionRecord } from '@/features/sessions/utils/sessionLogic';

import type { CallOutcome } from '@/features/researcher/callLog';

import type { Call, CaseloadStudent, PastCall, Phq9Taken } from '@/features/researcher/caseload';

function at(now: Date, daysBack: number, hour: number, minute = 0) {
  return new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - daysBack,
    hour,
    minute
  ).toISOString();
}

function hoursAgo(now: Date, hours: number) {
  return new Date(now.getTime() - hours * 3_600_000).toISOString();
}

/**
 * A believable set of nine answers adding up to `score`, with question 9 set to `item9`.
 * Points are spread from the first question onwards, at most 3 each.
 */
function phq9(score: number, item9: number, takenAt: string) {
  const answers = Array<number>(9).fill(0);
  answers[8] = item9;
  let left = score - item9;
  for (let round = 0; left > 0 && round < 3; round++) {
    for (let i = 0; i < 8 && left > 0; i++) {
      answers[i] += 1;
      left -= 1;
    }
  }
  return { answers, score, item9, at: takenAt };
}

/** A spread of 100 yes/no answers that varies by student, with question 76 set on its own. */
function epqr(seed: number, wishedDead: boolean, takenAt: string) {
  const answers = Array.from({ length: 100 }, (_, i) => (i * 7 + seed * 13) % 10 < 4 + (seed % 3));
  answers[75] = wishedDead;
  return { answers, at: takenAt };
}

/**
 * A mood for each day since joining, oldest first. `pattern` repeats across the weeks and
 * `lift` raises later weeks a little, so longer-running students show a trend. Null skips a
 * day, as real students do.
 */
function withNotes(entries: MoodEntry[], notes: Record<number, string>): MoodEntry[] {
  // Keys count back from the newest mood: 0 is the latest one.
  return entries.map((entry, i) => {
    const note = notes[entries.length - 1 - i];
    return note ? { ...entry, note } : entry;
  });
}

function moodHistory(now: Date, days: number, pattern: (number | null)[], lift = 0): MoodEntry[] {
  const entries: MoodEntry[] = [];
  for (let i = 0; i < days; i++) {
    const base = pattern[i % pattern.length];
    if (base === null) continue;
    const mood = Math.min(4, Math.max(0, Math.round(base + (lift * i) / Math.max(days, 1))));
    entries.push({ mood, at: at(now, days - 1 - i, 20) });
  }
  return entries;
}

const SESSION_1_PARTS = ['lesson', 'mood-check', 'quiz', 'journal'];

/** Session 1 answers keyed by its step ids, so the researcher sees what was really chosen. */
function session1(
  completedAt: string | undefined,
  picks: { noticed: number[]; pressures: number[]; scales: number[]; quiz: number[] },
  reflection?: string,
  partsDone = SESSION_1_PARTS
): SessionRecord {
  const answers: Record<string, StepAnswer> = {
    'myth-sad': false,
    'four-ways': ['thoughts', 'feelings', 'body', 'behaviour'],
    noticed: picks.noticed,
    pressures: picks.pressures,
    breathe: true,
    'myth-weak': false,
  };
  if (partsDone.includes('mood-check')) {
    ['sadness', 'motivation', 'sleep', 'energy', 'concentration'].forEach((id, i) => {
      answers[id] = picks.scales[i];
    });
  }
  if (partsDone.includes('quiz')) {
    ['q1', 'q2', 'q3'].forEach((id, i) => (answers[id] = picks.quiz[i]));
  }
  if (reflection) answers.reflect = reflection;
  return { done: partsDone, answers, completedAt };
}

/** Sessions 2 onwards have no written content yet, so only completion is recorded. */
function laterSessions(now: Date, count: number, joinedDaysAgo: number) {
  const sessions: Record<number, SessionRecord> = {};
  for (let id = 2; id <= count + 1; id++) {
    sessions[id] = { done: [], completedAt: at(now, joinedDaysAgo - (id - 1) * 7 - 2, 19) };
  }
  return sessions;
}

type MockOutcome = 'missed' | [minutes: number, rating: number | null, note?: string];

/** One check-in per week since joining, at the same time, newest first. */
function callHistory(
  now: Date,
  joinedDaysAgo: number,
  hour: number,
  outcomes: MockOutcome[]
): PastCall[] {
  return outcomes
    .map((outcome, i): PastCall => {
      const startsAt = at(now, joinedDaysAgo - 3 - i * 7, hour);
      if (outcome === 'missed') return { startsAt, attended: false };
      const [minutes, rating, note] = outcome;
      return { startsAt, attended: true, minutes, feedback: { rating, note } };
    })
    .reverse();
}

// Stand-in caseload for Grace until the backend serves real students. Dates are built around
// `now` so it always looks current.
export function mockCaseload(now = new Date()): { students: CaseloadStudent[]; calls: Call[] } {
  const students: CaseloadStudent[] = [
    {
      id: 's-tolu',
      name: 'Tolu Adebayo',
      week: 1,
      joinedAt: at(now, 2, 9),
      joinedBy: 'random',
      lastActiveAt: hoursAgo(now, 2),
      phq9: phq9(17, 1, at(now, 1, 9)),
      epqr: epqr(1, false, at(now, 1, 9)),
      moods: moodHistory(now, 2, [1]),
      sessions: {
        1: session1(
          undefined,
          { noticed: [0, 3, 5], pressures: [1, 4], scales: [], quiz: [] },
          undefined,
          ['lesson']
        ),
      },
      pastCalls: [],
    },
    {
      id: 's-chiamaka',
      name: 'Chiamaka Obi',
      week: 5,
      joinedAt: at(now, 30, 9),
      joinedBy: 'invite',
      lastActiveAt: hoursAgo(now, 5),
      phq9: phq9(12, 0, at(now, 30, 9)),
      epqr: epqr(2, false, at(now, 30, 9)),
      moods: withNotes(moodHistory(now, 30, [2, 2, 3, null, 2, 3, 3], 1.4), {
        1: 'Went for a walk with my roommate. Helped a lot.',
      }),
      sessions: {
        1: session1(
          at(now, 27, 19),
          { noticed: [0, 2, 4], pressures: [0, 2], scales: [4, 2, 2, 2, 3], quiz: [1, 0, 0] },
          'Mostly my sleep and my focus in class. I stopped going to the library with my friends.'
        ),
        ...laterSessions(now, 3, 30),
      },
      pastCalls: callHistory(now, 30, 10, [
        [26, 2, 'Nervous at first but it helped.'],
        [31, 3],
        [28, 3, 'Felt good to talk about the library.'],
        [30, 4],
      ]),
    },
    {
      id: 's-ifeanyi',
      name: 'Ifeanyi Nwosu',
      week: 2,
      joinedAt: at(now, 10, 9),
      joinedBy: 'random',
      lastActiveAt: at(now, 6, 18),
      phq9: phq9(13, 0, at(now, 9, 9)),
      epqr: epqr(3, true, at(now, 9, 9)),
      moods: moodHistory(now, 4, [2, 1, 2, 2]),
      sessions: {
        1: session1(
          at(now, 7, 20),
          { noticed: [1, 3], pressures: [2], scales: [3, 1, 3, 2, 2], quiz: [1, 1, 0] },
          'I don’t enjoy football anymore. I used to play every weekend.'
        ),
      },
      pastCalls: callHistory(now, 10, 15, ['missed']),
    },
    {
      id: 's-zainab',
      name: 'Zainab Bello',
      week: 4,
      joinedAt: at(now, 24, 9),
      joinedBy: 'invite',
      lastActiveAt: hoursAgo(now, 20),
      phq9: phq9(14, 0, at(now, 24, 9)),
      epqr: epqr(4, false, at(now, 24, 9)),
      moods: withNotes(moodHistory(now, 23, [2, 2, 1, 2, null, 1, 2], -1.2), {
        0: 'Couldn’t sleep again. Exams on Monday.',
        3: 'Skipped lectures, didn’t feel like seeing anyone.',
      }),
      sessions: {
        1: session1(
          at(now, 21, 20),
          { noticed: [0, 1, 4], pressures: [4, 3], scales: [4, 2, 1, 2, 2], quiz: [1, 0, 0] },
          'My family. I feel like I’m letting them down every time I call home.'
        ),
        ...laterSessions(now, 2, 24),
      },
      pastCalls: callHistory(now, 24, 14, [
        [24, 2],
        [29, 1, 'Hard week. Glad Grace listened.'],
        'missed',
      ]),
    },
    {
      id: 's-emeka',
      name: 'Emeka Okeke',
      week: 6,
      joinedAt: at(now, 38, 9),
      joinedBy: 'random',
      lastActiveAt: at(now, 3, 9),
      phq9: phq9(11, 0, at(now, 38, 9)),
      epqr: epqr(5, false, at(now, 38, 9)),
      moods: moodHistory(now, 36, [2, null, 3, null, 2, null, null], 0.6),
      sessions: {
        1: session1(
          at(now, 34, 20),
          { noticed: [3, 4], pressures: [0], scales: [3, 2, 3, 2, 2], quiz: [0, 0, 0] },
          'Concentration. I read the same page five times.'
        ),
        ...laterSessions(now, 1, 38),
      },
      pastCalls: callHistory(now, 38, 16, [[22, 2], 'missed', [18, 2], 'missed', [25, null]]),
    },
    {
      id: 's-seyi',
      name: 'Seyi Ogunleye',
      week: 3,
      joinedAt: at(now, 17, 9),
      joinedBy: 'invite',
      lastActiveAt: hoursAgo(now, 9),
      phq9: phq9(21, 0, at(now, 17, 9)),
      epqr: epqr(6, false, at(now, 17, 9)),
      moods: moodHistory(now, 17, [1, 2, 1, 2, 2, null, 2]),
      sessions: {
        1: session1(
          at(now, 14, 20),
          {
            noticed: [0, 1, 2, 3, 5],
            pressures: [0, 1, 2],
            scales: [5, 1, 1, 1, 2],
            quiz: [1, 0, 1],
          },
          'Everything really. Getting out of bed is the hardest part.'
        ),
        ...laterSessions(now, 1, 17),
      },
      pastCalls: callHistory(now, 17, 11, [
        [30, 1, 'Didn’t feel like talking much.'],
        [27, 2],
      ]),
    },
    {
      id: 's-adaeze',
      name: 'Adaeze Okafor',
      week: 8,
      joinedAt: at(now, 58, 9),
      joinedBy: 'random',
      lastActiveAt: hoursAgo(now, 20),
      phq9: phq9(13, 0, at(now, 58, 9)),
      phq9Final: phq9(7, 0, at(now, 1, 18)),
      epqr: epqr(7, false, at(now, 58, 9)),
      moods: moodHistory(now, 56, [1, 2, null, 2, 3, null, 2], 1.2),
      sessions: {
        1: session1(
          at(now, 54, 20),
          { noticed: [1, 2], pressures: [0, 2], scales: [3, 3, 2, 2, 3], quiz: [0, 0, 0] },
          'Exams and home at the same time. I stopped going out.'
        ),
        ...laterSessions(now, 7, 58),
      },
      pastCalls: callHistory(now, 58, 11, [
        [24, 3],
        [20, 3],
        'missed',
        [26, 3, 'Felt lighter after this one.'],
        [22, 4],
        [18, 3],
        [25, 4],
      ]),
    },
  ];
  const calls: Call[] = [
    { id: 'seed-s-chiamaka', studentId: 's-chiamaka', startsAt: at(now, 0, 10), durationMin: 30 },
    { id: 'seed-s-zainab', studentId: 's-zainab', startsAt: at(now, 0, 14), durationMin: 30 },
    { id: 'seed-s-emeka', studentId: 's-emeka', startsAt: at(now, 0, 16, 30), durationMin: 30 },
    { id: 'seed-s-seyi', studentId: 's-seyi', startsAt: at(now, -1, 11), durationMin: 30 },
    { id: 'seed-s-tolu', studentId: 's-tolu', startsAt: at(now, -1, 15), durationMin: 30 },
  ];
  return { students, calls };
}
