import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import type { Researcher } from '@/features/researcher/types/researcher.types';
import { useSessionStore } from '@/stores/session.store';

import { toStudentAlerts } from './alerts';
import { withLoggedCalls } from './callLog';
import { useCallLog } from './callLogStore';
import { useAlertList } from './hooks/useAlerts';
import { useCaseload } from './hooks/useCaseload';
import {
  DEFAULT_SETTINGS,
  useResearcherProfile,
  useResearcherSettings,
} from './hooks/useResearcherAccount';
import { allCalls } from './schedule';
import { useSchedule } from './scheduleStore';

/**
 * Everything the researcher screens show: their own profile and settings and their real students
 * and their alerts from the server, plus calls booked on this phone until calls move to the server
 * (B5.5). "Now" is refreshed on focus so "today" stays current.
 */
export function useResearcher() {
  const [now, setNow] = useState(() => new Date());
  useFocusEffect(useCallback(() => setNow(new Date()), []));
  const userId = useSessionStore((s) => s.user?.id);
  const profile = useResearcherProfile();
  const settings = useResearcherSettings().data ?? DEFAULT_SETTINGS;
  const caseload = useCaseload();
  const { bookings, cancelled } = useSchedule();
  const alertList = useAlertList();
  const callLog = useCallLog();
  const records = Object.values(callLog);

  const researcher: Researcher | null =
    profile.data && userId
      ? {
          id: userId,
          name: profile.data.name,
          title: profile.data.title ?? '',
          bio: profile.data.bio ?? '',
          inviteCode: profile.data.inviteCode,
          accepting: profile.data.accepting,
          capacity: profile.data.capacity,
          studentCount: caseload.students.length,
        }
      : null;

  return {
    researcher,
    settings,
    now,
    isLoading: profile.isLoading || caseload.isLoading,
    error: profile.error ?? caseload.error,
    refetch: () => {
      void profile.refetch();
      void alertList.refetch();
      caseload.refetch();
    },
    students: caseload.students.map((s) => ({
      ...s,
      pastCalls: withLoggedCalls(
        s.pastCalls,
        records.filter((r) => r.studentId === s.id)
      ),
    })),
    // A call with a note has happened, so it leaves the upcoming list.
    calls: allCalls([], bookings, cancelled).filter((c) => !callLog[c.id]),
    alerts: toStudentAlerts(alertList.data ?? [], caseload.students),
  };
}
