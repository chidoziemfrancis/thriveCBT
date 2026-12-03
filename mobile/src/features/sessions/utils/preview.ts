import { isTestAccount } from '@/features/auth';
import { getPreferences } from '@/lib/preferences';
import { useSessionStore } from '@/stores/session.store';

import { SESSIONS } from '../constants/sessions';

/** Only test accounts and development builds can open sessions ahead of their week. */
export function canPreviewSessions(): boolean {
  return __DEV__ || isTestAccount(useSessionStore.getState().user?.email);
}

/** The last session the student can open: their week, or every session when previewing. */
export function unlockedThrough(week: number): number {
  return canPreviewSessions() && getPreferences().previewSessions ? SESSIONS.length : week;
}
