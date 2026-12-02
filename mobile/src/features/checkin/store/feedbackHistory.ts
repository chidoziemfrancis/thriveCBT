import { readJson, writeJson } from '@/lib/storage';

const FEEDBACK_KEY = 'checkin_feedback';

/**
 * The calls this student has shared feedback on from this phone, for the end-of-study recap.
 * The feedback itself is saved on the server.
 */
export function getCheckInHistory(): string[] {
  const saved = readJson<unknown[]>(FEEDBACK_KEY, []);
  // Older versions kept the whole answer here; only the call matters now.
  return saved.map((entry) =>
    typeof entry === 'string' ? entry : String((entry as { checkInId?: string }).checkInId)
  );
}

export function recordFeedbackSent(checkInId: string) {
  const history = getCheckInHistory();
  if (history.includes(checkInId)) return;
  writeJson(FEEDBACK_KEY, [...history, checkInId]);
}
