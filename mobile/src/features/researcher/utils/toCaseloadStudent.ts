import type { CaseloadStudent, PastCall, Phq9Taken } from '../caseload';
import type {
  ServerPastCall,
  StudentEpqr,
  StudentMoods,
  StudentPhq9,
  StudentSessions,
  StudentSummary,
} from '../types/researcher.types';

export type StudentData = {
  summary: StudentSummary;
  phq9: StudentPhq9;
  epqr: StudentEpqr | null;
  moods: StudentMoods['items'];
  sessions: StudentSessions['items'];
  calls: ServerPastCall[];
};

function taken(result: StudentPhq9['baseline']): Phq9Taken | undefined {
  if (!result) return undefined;
  return {
    answers: result.answers,
    score: result.score,
    item9: result.answers[8] ?? 0,
    at: result.takenAt,
  };
}

/** A call as the call log shows it; the server leaves out what wasn't written or shared. */
export function toPastCall(call: ServerPastCall): PastCall {
  const note = call.researcherNote;
  return {
    id: call.id,
    startsAt: call.startsAt,
    durationMin: call.durationMin,
    attended: call.attended,
    ...(call.attended && call.minutes !== null ? { minutes: call.minutes } : {}),
    ...(call.feedback
      ? {
          feedback: {
            rating: call.feedback.rating,
            ...(call.feedback.note ? { note: call.feedback.note } : {}),
          },
        }
      : {}),
    ...(note && (note.outcome || note.text)
      ? {
          researcherNote: {
            ...(note.outcome ? { outcome: note.outcome } : {}),
            ...(note.text ? { text: note.text } : {}),
          },
        }
      : {}),
  };
}

/**
 * One real student in the shape the researcher screens already use. Messages come from the
 * server with chat (B6); until then they're empty.
 */
export function toCaseloadStudent({
  summary,
  phq9,
  epqr,
  moods,
  sessions,
  calls,
}: StudentData): CaseloadStudent {
  return {
    id: summary.id,
    name: summary.name ?? 'Student',
    week: summary.studyWeek,
    joinedAt: summary.assignedAt,
    joinedBy: summary.method,
    lastActiveAt: summary.lastActiveAt ?? summary.assignedAt,
    // A matched student has always taken the first PHQ-9, which comes before matching.
    phq9: taken(phq9.baseline) ?? { answers: [], score: 0, item9: 0, at: summary.assignedAt },
    ...(phq9.final ? { phq9Final: taken(phq9.final) } : {}),
    ...(epqr ? { epqr: { answers: epqr.answers, at: epqr.takenAt } } : {}),
    moods: moods.map((m) => ({
      id: m.id,
      mood: m.mood,
      at: m.at,
      ...(m.note ? { note: m.note } : {}),
    })),
    sessions: Object.fromEntries(
      sessions.map((s) => [
        s.sessionId,
        {
          done: s.done,
          answers: s.answers,
          ...(s.completedAt ? { completedAt: s.completedAt } : {}),
        },
      ])
    ),
    pastCalls: calls.map(toPastCall),
    messages: [],
  };
}
