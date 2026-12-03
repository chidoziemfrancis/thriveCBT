import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { getPreferences, setPreference } from '@/lib/preferences';
import { readJson, removeKey, writeJson } from '@/lib/storage';

import { pushService } from '../api/push.service';
import { CHANNELS } from '../constants/channels';

const TOKEN_KEY = 'push_token';
const SIGN_OUT_WAIT_MS = 3_000;

// Banners still show while the app is open; message pushes aren't sent then anyway.
export function showPushesInApp() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

async function makeChannels() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNELS.default.id, {
    name: CHANNELS.default.name,
    importance: AndroidImportance.DEFAULT,
  });
  await Notifications.setNotificationChannelAsync(CHANNELS.urgent.id, {
    name: CHANNELS.urgent.name,
    importance: AndroidImportance.MAX,
    vibrationPattern: [0, 400, 200, 400],
  });
}

function phoneTimeZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
}

/**
 * Sends this phone's push token to the server. Safe to call often: it does nothing without
 * permission, on a simulator, or in Expo Go, where remote pushes don't work.
 */
export async function registerPush({ ask = false }: { ask?: boolean } = {}): Promise<void> {
  try {
    if (!Device.isDevice) return;
    await makeChannels();
    let { granted, canAskAgain } = await Notifications.getPermissionsAsync();
    if (!granted && ask && canAskAgain && !getPreferences().remindersAsked) {
      setPreference('remindersAsked', true);
      ({ granted } = await Notifications.requestPermissionsAsync());
    }
    if (!granted) return;
    const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    await pushService.register({
      token,
      platform: Platform.OS === 'ios' ? 'ios' : 'android',
      timeZone: phoneTimeZone(),
    });
    writeJson(TOKEN_KEY, token);
  } catch {
    // Tried again next time the app comes to the front.
  }
}

/** Stops pushes to this phone before signing out, for a few seconds at most. */
export async function unregisterPush(): Promise<void> {
  const token = readJson<string | null>(TOKEN_KEY, null);
  removeKey(TOKEN_KEY);
  void Notifications.setBadgeCountAsync(0).catch(() => undefined);
  if (!token) return;
  await Promise.race([
    pushService.remove(token).catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, SIGN_OUT_WAIT_MS)),
  ]);
}
