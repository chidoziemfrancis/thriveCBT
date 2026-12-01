import { useMutation } from '@tanstack/react-query';

import type { ApiError } from '@/lib/api-error';

import { researcherService } from '../api/researcher.service';
import type { StudentEmergencyContact } from '../types/researcher.types';

/**
 * Opens a student's emergency contact when the researcher asks. A mutation rather than a query,
 * so it's never loaded in advance or kept in the cache: each look is one request, and the server
 * records every one.
 */
export function useOpenEmergencyContact() {
  return useMutation<StudentEmergencyContact, ApiError, string>({
    mutationFn: researcherService.getEmergencyContact,
  });
}
