import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';

import { useSessionStore } from '@/stores/session.store';

import { pushRoute } from '../utils/pushRoute';

const handled = new Set<string>();

/** Opens the screen for a tapped push. Used inside the signed-in tabs, so it runs after unlock. */
export function usePushOpen() {
  const response = Notifications.useLastNotificationResponse();
  const role = useSessionStore((s) => s.user?.role);

  useEffect(() => {
    if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const id = response.notification.request.identifier;
    if (handled.has(id)) return;
    handled.add(id);
    void Notifications.clearLastNotificationResponseAsync().catch(() => undefined);
    const route = pushRoute(response.notification.request.content.data, role);
    if (route) router.push(route);
  }, [response, role]);
}
