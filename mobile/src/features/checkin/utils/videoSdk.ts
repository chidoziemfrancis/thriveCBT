import Constants, { ExecutionEnvironment } from 'expo-constants';
import { NativeModules, Platform } from 'react-native';

type DailySdk = typeof import('@daily-co/react-native-daily-js');

// The server's log mode, used until the Daily account is set up.
const LOCAL_ROOM_HOST = 'local.invalid';

/** Real video needs a development build; Expo Go, the web and the server's log mode get the demo call. */
export function isDemoRoom(roomUrl: string): boolean {
  if (Platform.OS === 'web') return true;
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return true;
  if (!NativeModules.WebRTCModule) return true;
  try {
    return new URL(roomUrl).hostname === LOCAL_ROOM_HOST;
  } catch {
    return true;
  }
}

// Loaded only when needed, so builds without the native WebRTC module never touch it.
let sdk: Promise<DailySdk> | null = null;
export function loadVideoSdk(): Promise<DailySdk> {
  sdk ??= import('@daily-co/react-native-daily-js');
  return sdk;
}
