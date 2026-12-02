import { useEffect } from 'react';

import { useSessionStore } from '@/stores/session.store';

import { startOutbox } from '../api/outboxSender';

export function useOutboxSender() {
  const owner = useSessionStore((s) =>
    s.status === 'signedIn' && (s.user?.role === 'student' || s.user?.role === 'researcher')
      ? s.user.id
      : null
  );
  useEffect(() => (owner ? startOutbox(owner) : undefined), [owner]);
}
