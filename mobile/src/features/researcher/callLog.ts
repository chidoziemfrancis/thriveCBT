import type { CallNoteBody } from './types/researcher.types';

export type CallOutcome = 'good' | 'concerns';

export const OUTCOME_LABELS: Record<CallOutcome, string> = {
  good: 'Went well',
  concerns: 'Some concerns',
};

/** What the researcher noted after a call. Only researchers and the study team see it. */
export function callNote({
  attended,
  seconds,
  outcome,
  note,
}: {
  attended: boolean;
  seconds: number;
  outcome?: CallOutcome;
  note?: string;
}): CallNoteBody {
  const text = note?.trim();
  return {
    attended,
    // A call that connected counts as at least a minute.
    minutes: attended ? Math.min(180, Math.max(1, Math.round(seconds / 60))) : 0,
    ...(attended && outcome ? { outcome } : {}),
    ...(text ? { note: text } : {}),
  };
}
