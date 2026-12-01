import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { ApiError } from '@/lib/api-error';

import { researcherKeys, researcherService } from '../api/researcher.service';
import { DEFAULT_HOURS, type DayHours } from '../schedule';
import type {
  ResearcherProfile,
  ResearcherProfileUpdate,
  ResearcherSettings,
} from '../types/researcher.types';

/** Shown until the server answers; the same defaults the server starts with. */
export const DEFAULT_SETTINGS: ResearcherSettings = {
  hours: [0, 1, 2, 3, 4, 5, 6].map((day) => DEFAULT_HOURS[day]),
  notify: { messages: true, calls: true },
};

export function useResearcherProfile() {
  return useQuery<ResearcherProfile, ApiError>({
    queryKey: researcherKeys.profile(),
    queryFn: researcherService.getProfile,
  });
}

export function useUpdateResearcherProfile() {
  const queryClient = useQueryClient();
  return useMutation<ResearcherProfile, ApiError, ResearcherProfileUpdate>({
    mutationFn: researcherService.updateProfile,
    onSuccess: (profile) => queryClient.setQueryData(researcherKeys.profile(), profile),
  });
}

export function useResearcherSettings() {
  return useQuery<ResearcherSettings, ApiError>({
    queryKey: researcherKeys.settings(),
    queryFn: researcherService.getSettings,
  });
}

/**
 * Switches and hours change on screen straight away and go back if the save fails, so the
 * settings feel as quick as they did when they only lived on the phone.
 */
export function useSaveResearcherSettings() {
  const queryClient = useQueryClient();
  const key = researcherKeys.settings();
  return useMutation<
    ResearcherSettings,
    ApiError,
    ResearcherSettings,
    ResearcherSettings | undefined
  >({
    mutationFn: researcherService.saveSettings,
    onMutate: async (next) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<ResearcherSettings>(key);
      queryClient.setQueryData(key, next);
      return previous;
    },
    onError: (_error, _next, previous) => {
      if (previous) queryClient.setQueryData(key, previous);
    },
    onSuccess: (saved) => queryClient.setQueryData(key, saved),
  });
}

/** Changes one weekday's hours, keeping the rest. */
export function withDayHours(
  settings: ResearcherSettings,
  day: number,
  patch: Partial<DayHours>
): ResearcherSettings {
  return {
    ...settings,
    hours: settings.hours.map((hours, i) => (i === day ? { ...hours, ...patch } : hours)),
  };
}
