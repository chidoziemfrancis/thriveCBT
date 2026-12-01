import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { MOCK_RESEARCHERS } from '@/features/researcher/mockResearchers';
import { useSessionStore } from '@/stores/session.store';

import { mockCaseload } from './caseload';
import { handledIds } from './alerts';
import { withLoggedCalls } from './callLog';
import { useCallLog } from './callLogStore';
import { useAlertEvents } from './alertStore';
import { allCalls } from './schedule';
import { useSchedule } from './scheduleStore';
import {
  DEFAULT_SETTINGS,
  useResearcherProfile,
  useResearcherSettings,
} from './hooks/useResearcherAccount';

function read(now = new Date()) {
  // The researcher side still runs on mock data until B5: every researcher sees Grace's students.
  const id = useSessionStore.getState().user?.role === 'student' ? null : 'r-grace';
  const researcher = MOCK_RESEARCHERS.find((r) => r.id === id) ?? null;
  // Only Grace has mock students; anyone else starts empty until the backend exists.
  const caseload = id === 'r-grace' ? mockCaseload(now) : { students: [], calls: [] };
  return { researcher, ...caseload, now };
}

/** Rebuilt on focus so "today" stays current. */
export function useResearcher() {
  const [state, setState] = useState(() => read());
  useFocusEffect(useCallback(() => setState(read()), []));
  const { bookings, cancelled } = useSchedule();
  const alertEvents = useAlertEvents();
  const profile = useResearcherProfile().data;
  const settings = useResearcherSettings().data ?? DEFAULT_SETTINGS;
  const callLog = useCallLog();
  const records = Object.values(callLog);
  // The researcher's own profile comes from the server; students, calls and alerts are still
  // demo data until B5.2 to B5.5. The id is the real account's, so no demo photo is shown.
  const userId = useSessionStore((s) => s.user?.id);
  const researcher =
    state.researcher && profile && userId
      ? {
          ...state.researcher,
          id: userId,
          name: profile.name,
          title: profile.title ?? '',
          bio: profile.bio ?? '',
          capacity: profile.capacity,
          accepting: profile.accepting,
          inviteCode: profile.inviteCode,
        }
      : null;
  return {
    ...state,
    researcher,
    settings,
    students: state.students.map((s) => ({
      ...s,
      pastCalls: withLoggedCalls(
        s.pastCalls,
        records.filter((r) => r.studentId === s.id)
      ),
    })),
    // A call with a note has happened, so it leaves the upcoming list.
    calls: allCalls(state.calls, bookings, cancelled).filter((c) => !callLog[c.id]),
    alertEvents,
    handled: handledIds(alertEvents),
  };
}
