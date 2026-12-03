import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';

/** Keeps the number on the app icon at the unread message count while the app is open. */
export function useAppBadge(count: number) {
  useEffect(() => {
    void Notifications.setBadgeCountAsync(count).catch(() => undefined);
  }, [count]);
}
