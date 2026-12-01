import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { ApiError } from '@/lib/api-error';

import { researcherKeys, researcherService } from '../api/researcher.service';
import type {
  AlertEventBody,
  ServerAlert,
  ServerAlertDetail,
  ServerAlertEvent,
} from '../types/researcher.types';

export function useAlertList() {
  return useQuery<ServerAlert[], ApiError>({
    queryKey: researcherKeys.alerts(),
    queryFn: researcherService.listAlerts,
  });
}

export function useAlertDetail(id: string) {
  return useQuery<ServerAlertDetail, ApiError>({
    queryKey: researcherKeys.alert(id),
    queryFn: () => researcherService.getAlert(id),
  });
}

/**
 * Records what the researcher did. Saved on the server before it shows, so the record is never
 * one the server doesn't have; the list and the student list's alert counts refresh after.
 */
export function useAddAlertEvent(id: string) {
  const queryClient = useQueryClient();
  return useMutation<ServerAlertEvent, ApiError, AlertEventBody>({
    mutationFn: (body) => researcherService.addAlertEvent(id, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: researcherKeys.alerts() });
      void queryClient.invalidateQueries({ queryKey: [...researcherKeys.students()], exact: true });
    },
  });
}
