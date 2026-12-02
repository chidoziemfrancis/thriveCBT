import type { Message } from '@/features/chat/chatLogic';
import type { Assignment } from '@/features/assignment';
import type { MoodEntry } from '@/features/mood/utils/moodLog';
import type { SessionRecord } from '@/features/sessions/utils/sessionLogic';

import type { CallOutcome } from './callLog';

export type Phq9Taken = { answers: number[]; score: number; item9: number; at: string };

export type CaseloadStudent = {
  id: string;
  name: string;
  week: number;
  joinedAt: string;
  joinedBy: Assignment['method'];
  lastActiveAt: string;
  /**
   * The PHQ-9 from sign-up: each answer (0 to 3, in question order), the total, and question 9
   * (thoughts of self-harm) on its own because safety checks key off it.
   */
  phq9: Phq9Taken;
  /** The same questionnaire again at the end of week 8, once the student has taken it. */
  phq9Final?: Phq9Taken;
  /** The EPQ-R taken at the start: all 100 yes/no answers, in question order. */
  epqr?: { answers: boolean[]; at: string };
  /** Every mood logged since joining, oldest first. */
  moods: MoodEntry[];
  /** Each session's progress and answers, keyed by session number, as on the student side. */
  sessions: Record<number, SessionRecord>;
  /** Weekly check-ins that have already happened, newest first. */
  pastCalls: PastCall[];
  /** The chat with their researcher, oldest first. */
  messages: Message[];
};

/**
 * A check-in that has happened. Feedback is what the student chose to share afterwards: a
 * mood face (0 to 4) and an optional note. Calls are never recorded.
 */
export type PastCall = {
  /** The booking on the server; lets an unwritten call be written up from the call log. */
  id?: string;
  startsAt: string;
  /** Null until the researcher writes up the call. */
  attended: boolean | null;
  /** How long the call was booked for. */
  durationMin?: number;
  minutes?: number;
  feedback?: { rating: number | null; note?: string };
  researcherNote?: { outcome?: CallOutcome; text?: string };
};

export type Call = {
  id: string;
  studentId: string;
  startsAt: string;
  durationMin: number;
  /** A note from the researcher, shown to the student with the booking. */
  note?: string;
  /** True when the call was booked to repeat every week. */
  weekly?: boolean;
};

/** Sessions the student has finished. */
export function sessionsCompleted(student: CaseloadStudent): number {
  return Object.values(student.sessions).filter((r) => r.completedAt).length;
}

/** How many check-ins happened, and how many were missed. */
export function callCounts(calls: PastCall[]) {
  const missed = calls.filter((c) => c.attended === false).length;
  return { total: calls.length, attended: calls.length - missed, missed };
}
