import { useEffect, useState } from 'react';

import { liveSocket } from '@/lib/live/liveSocket';
import { useSessionStore } from '@/stores/session.store';

import { activeCall } from '../store/activeCall';

type CallFrame = { checkInId: string; by: 'student' | 'researcher' };

// Long enough to notice, short enough not to linger after the moment has passed.
const SHOW_MS = 60_000;

/** The check-in the other person just joined, from the live connection, until dismissed. */
export function useIncomingCall() {
  const role = useSessionStore((s) => s.user?.role);
  const [incoming, setIncoming] = useState<string | null>(null);

  useEffect(() => {
    if (role !== 'student' && role !== 'researcher') return;
    return liveSocket.on('call', (data) => {
      const { checkInId, by } = data as CallFrame;
      if (by === role || activeCall.get() === checkInId) return;
      setIncoming(checkInId);
    });
  }, [role]);

  useEffect(() => {
    if (!incoming) return;
    const timer = setTimeout(() => setIncoming(null), SHOW_MS);
    return () => clearTimeout(timer);
  }, [incoming]);

  return { checkInId: incoming, role, dismiss: () => setIncoming(null) };
}
