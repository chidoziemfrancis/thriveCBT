import { useState } from 'react';

import type { Call } from '../caseload';
import { useResearcher } from '../useResearcher';

/**
 * One booked call and its student. Once found, the call is kept, so a screen can still show what
 * was cancelled or written up after it leaves the list. An older call not yet written up is found
 * in the student's call log.
 */
export function useCall(callId: string) {
  const researcher = useResearcher();
  const { calls, students } = researcher;
  const logged = students
    .flatMap((s) => s.pastCalls.map((c) => ({ ...c, studentId: s.id })))
    .find((c) => c.id === callId && c.attended === null);
  const found: Call | undefined =
    calls.find((c) => c.id === callId) ??
    (logged && {
      id: callId,
      studentId: logged.studentId,
      startsAt: logged.startsAt,
      durationMin: 0,
    });
  const [kept, setKept] = useState(found);
  if (found && found.id !== kept?.id) setKept(found);
  const call = found ?? kept;
  return {
    ...researcher,
    call,
    student: call && students.find((s) => s.id === call.studentId),
  };
}
