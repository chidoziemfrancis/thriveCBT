import { AppState } from 'react-native';
import { useSyncExternalStore } from 'react';

import { env } from '@/config/env';
import { currentAccessToken, refreshOnce } from '@/lib/axios';

type Frame = { event: string; data: unknown };
// React Native's WebSocket takes headers as a third argument; the DOM typings don't know it.
type NativeWebSocket = new (
  url: string,
  protocols: null,
  options: { headers: Record<string, string> }
) => WebSocket;
type Handler = (data: unknown) => void;

const CLOSE_UNAUTHORISED = 4401;
const RETRY_MS = [1_000, 2_000, 5_000, 10_000, 30_000];

export const LIVE_URL = `${env.apiUrl.replace(/^http/, 'ws')}/live`;

let socket: WebSocket | null = null;
let wanted = false;
let attempt = 0;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let connected = false;
let appState: string | null | undefined = AppState.currentState;
const handlers = new Map<string, Set<Handler>>();
const statusListeners = new Set<() => void>();

function setConnected(next: boolean) {
  if (connected === next) return;
  connected = next;
  statusListeners.forEach((listener) => listener());
}

function scheduleRetry() {
  if (!wanted || retryTimer) return;
  const delay = RETRY_MS[Math.min(attempt, RETRY_MS.length - 1)];
  attempt += 1;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    open();
  }, delay);
}

function open() {
  if (!wanted || socket || appState !== 'active') return;
  const token = currentAccessToken();
  if (!token) {
    void refreshOnce().then((fresh) => (fresh ? open() : undefined), scheduleRetry);
    return;
  }
  const ws = new (WebSocket as unknown as NativeWebSocket)(LIVE_URL, null, {
    headers: { Authorization: `Bearer ${token}` },
  });
  socket = ws;
  ws.onmessage = (event) => {
    let frame: Frame;
    try {
      frame = JSON.parse(String(event.data)) as Frame;
    } catch {
      return;
    }
    if (frame.event === 'ready') {
      attempt = 0;
      setConnected(true);
    }
    handlers.get(frame.event)?.forEach((handler) => handler(frame.data));
  };
  ws.onclose = (event) => {
    // close() clears `socket` first, so a close we asked for isn't retried.
    if (socket !== ws) return;
    socket = null;
    setConnected(false);
    if (!wanted) return;
    if (event.code === CLOSE_UNAUTHORISED) {
      // The access token expired; a fresh one opens it again, no token means signed out.
      refreshOnce().then((fresh) => (fresh ? open() : undefined), scheduleRetry);
      return;
    }
    scheduleRetry();
  };
}

function close() {
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = null;
  const ws = socket;
  socket = null;
  ws?.close();
  setConnected(false);
}

// Closed in the background to save battery; opened again when the app comes back.
AppState.addEventListener('change', (next) => {
  appState = next;
  if (next === 'active') {
    attempt = 0;
    open();
  } else {
    close();
  }
});

export const liveSocket = {
  start() {
    wanted = true;
    attempt = 0;
    open();
  },
  stop() {
    wanted = false;
    close();
  },
  send(event: string, data: unknown) {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ event, data }));
  },
  on(event: string, handler: Handler) {
    const set = handlers.get(event) ?? new Set<Handler>();
    set.add(handler);
    handlers.set(event, set);
    return () => {
      set.delete(handler);
    };
  },
  isConnected: () => connected,
};

export function useLiveConnected(): boolean {
  return useSyncExternalStore(
    (listener) => {
      statusListeners.add(listener);
      return () => {
        statusListeners.delete(listener);
      };
    },
    () => connected
  );
}
