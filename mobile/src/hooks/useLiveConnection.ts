import { useEffect } from 'react';

import { liveSocket } from '@/lib/live/liveSocket';
import { useSessionStore } from '@/stores/session.store';

export function useLiveConnection() {
  const signedIn = useSessionStore((s) => s.status === 'signedIn');
  const role = useSessionStore((s) => s.user?.role);
  const chats = signedIn && (role === 'student' || role === 'researcher');

  useEffect(() => {
    if (!chats) return;
    liveSocket.start();
    return () => liveSocket.stop();
  }, [chats]);
}
