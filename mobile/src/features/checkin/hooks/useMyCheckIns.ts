import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { ApiError } from '@/lib/api-error';

import { checkInKeys, checkInsService } from '../api/checkins.service';
import { nextCheckIn, type CheckIn } from '../checkinLogic';
import { recordFeedbackSent } from '../store/feedbackHistory';
import type { CallFeedbackBody, MyCheckIn } from '../types/checkin.types';

/** Only asked for once the student has a researcher, who is the one who books the calls. */
export function useMyCheckIns(hasResearcher: boolean) {
  return useQuery<MyCheckIn[], ApiError>({
    queryKey: checkInKeys.mine(),
    queryFn: checkInsService.list,
    enabled: hasResearcher,
  });
}

/** The call to show and join: the soonest one that hasn't ended, or null if none is booked. */
export function useNextCheckIn(hasResearcher: boolean, now = new Date()): CheckIn | null {
  const { data } = useMyCheckIns(hasResearcher);
  return hasResearcher ? nextCheckIn(data ?? [], now) : null;
}

/**
 * Sent once per call. A call that already has feedback, or hasn't started yet (a test call), has
 * nothing more to save, so those answers count as done.
 */
export function useSendCallFeedback() {
  const queryClient = useQueryClient();
  return useMutation<void, ApiError, { checkInId: string; body: CallFeedbackBody }>({
    mutationFn: ({ checkInId, body }) => checkInsService.sendFeedback(checkInId, body),
    onSuccess: (_sent, { checkInId }) => {
      recordFeedbackSent(checkInId);
      void queryClient.invalidateQueries({ queryKey: checkInKeys.mine() });
    },
  });
}
