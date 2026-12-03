import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useSessionStore } from '@/stores/session.store';

import { registerPush, showPushesInApp } from '../utils/pushToken';

/** Keeps the server's copy of this phone's token and time zone fresh while signed in. */
export function usePushRegistration() {
  const role = useSessionStore((s) => (s.status === 'signedIn' ? s.user?.role : undefined));
  const userId = useSessionStore((s) => s.user?.id);

  useEffect(() => {
    if (role !== 'student' && role !== 'researcher') return;
    showPushesInApp();
    // Students are asked during onboarding; researchers here, since urgent alerts need it.
    const ask = role === 'researcher';
    void registerPush({ ask });
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void registerPush();
    });
    return () => subscription.remove();
  }, [role, userId]);
}
