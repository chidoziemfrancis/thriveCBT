import { useQueries, useQuery } from '@tanstack/react-query';

import type { ApiError } from '@/lib/api-error';

import { researcherKeys, researcherService } from '../api/researcher.service';
import type { CaseloadStudent } from '../caseload';
import type { CaseloadItem } from '../types/researcher.types';
import { toCaseloadStudent } from '../utils/toCaseloadStudent';

const PARTS = ['summary', 'phq9', 'epqr', 'moods', 'sessions', 'calls'] as const;

const fetchPart = {
  summary: researcherService.getSummary,
  phq9: researcherService.getPhq9,
  epqr: researcherService.getEpqr,
  moods: researcherService.getMoods,
  sessions: researcherService.getSessions,
  calls: researcherService.getPastCalls,
};

export type CaseloadState = {
  students: CaseloadStudent[];
  isLoading: boolean;
  error: ApiError | null;
  refetch: () => void;
};

/**
 * The researcher's real students, each filled in with their summary, PHQ-9s, EPQ-R, moods,
 * sessions and past calls, so every researcher screen (home, alerts, the student list and details) shows the
 * same people.
 */
export function useCaseload(): CaseloadState {
  const list = useQuery<CaseloadItem[], ApiError>({
    queryKey: researcherKeys.students(),
    queryFn: researcherService.listStudents,
  });
  const ids = (list.data ?? []).map((item) => item.id);
  const parts = useQueries({
    queries: ids.flatMap((id) =>
      PARTS.map((part) => ({
        queryKey: researcherKeys.student(id, part),
        queryFn: () => fetchPart[part](id),
      }))
    ),
  });

  const error = (list.error ?? parts.find((p) => p.error)?.error ?? null) as ApiError | null;
  const ready = list.isSuccess && parts.every((p) => p.isSuccess);
  const students = ready
    ? ids.map((id, i) => {
        const [summary, phq9, epqr, moods, sessions, calls] = parts
          .slice(i * PARTS.length, (i + 1) * PARTS.length)
          .map((p) => p.data);
        return toCaseloadStudent({
          summary,
          phq9,
          epqr,
          moods,
          sessions,
          calls,
        } as Parameters<typeof toCaseloadStudent>[0]);
      })
    : [];

  return {
    students,
    isLoading: list.isLoading || (list.isSuccess && !ready && !error),
    error,
    refetch: () => {
      void list.refetch();
      parts.forEach((p) => void p.refetch());
    },
  };
}
