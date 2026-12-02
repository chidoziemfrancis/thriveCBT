import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { ApiError } from '@/lib/api-error';

import { researcherKeys, researcherService } from '../api/researcher.service';
import type {
  BookCheckInBody,
  CallNoteBody,
  MoveCheckInBody,
  ServerCheckIn,
} from '../types/researcher.types';

/** The researcher's booked calls, from yesterday to two weeks ahead. */
export function useCheckIns() {
  return useQuery<ServerCheckIn[], ApiError>({
    queryKey: researcherKeys.checkIns(),
    queryFn: researcherService.listCheckIns,
  });
}

/**
 * Puts what the server just saved into the list straight away, so the next screen finds the call,
 * then asks the server again.
 */
function useRefreshCalls() {
  const queryClient = useQueryClient();
  return (studentId?: string, saved: ServerCheckIn[] = []) => {
    if (saved.length > 0) {
      const ids = new Set(saved.map((c) => c.id));
      queryClient.setQueryData<ServerCheckIn[]>(researcherKeys.checkIns(), (list) => [
        ...(list ?? []).filter((c) => !ids.has(c.id)),
        ...saved,
      ]);
    }
    void queryClient.invalidateQueries({ queryKey: researcherKeys.checkIns() });
    if (studentId) {
      void queryClient.invalidateQueries({ queryKey: researcherKeys.student(studentId, 'calls') });
    }
  };
}

/**
 * Books on the server first, so a booking is never shown that the student can't see. The server
 * checks the researcher's hours and that neither person already has a call at that time.
 */
export function useBookCheckIn() {
  const refresh = useRefreshCalls();
  return useMutation<ServerCheckIn[], ApiError, BookCheckInBody>({
    mutationFn: researcherService.bookCheckIn,
    onSuccess: (calls) => refresh(undefined, calls),
  });
}

export function useMoveCheckIn() {
  const refresh = useRefreshCalls();
  return useMutation<ServerCheckIn, ApiError, { id: string; body: MoveCheckInBody }>({
    mutationFn: ({ id, body }) => researcherService.moveCheckIn(id, body),
    onSuccess: (call) => refresh(undefined, [call]),
  });
}

export function useCancelCheckIn() {
  const refresh = useRefreshCalls();
  return useMutation<void, ApiError, string>({
    mutationFn: researcherService.cancelCheckIn,
    onSuccess: () => refresh(),
  });
}

/** Saving a note moves the call from the upcoming list to the student's call log. */
export function useSaveCallNote() {
  const refresh = useRefreshCalls();
  return useMutation<void, ApiError, { id: string; studentId: string; body: CallNoteBody }>({
    mutationFn: ({ id, body }) => researcherService.saveCallNote(id, body),
    onSuccess: (_saved, { studentId }) => refresh(studentId),
  });
}
