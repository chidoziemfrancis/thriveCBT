import * as Crypto from 'expo-crypto';
import { AppState } from 'react-native';

import { type ApiError, isOffline, toApiError } from '@/lib/api-error';
import { api } from '@/lib/axios';
import { liveSocket } from '@/lib/live/liveSocket';
import { queryClient } from '@/lib/query-client';
import { useSessionStore } from '@/stores/session.store';

import {
  addToOutbox,
  keepOutboxFor,
  type OutboxMessage,
  readOutbox,
  removeFromOutbox,
  updateInOutbox,
} from '../store/outbox';
import type { SendMessageBody, ServerMessage } from '../types/chat.types';
import { type MessagePages, withMessage } from '../utils/messagePages';

const RETRY_MS = [2_000, 5_000, 15_000, 30_000, 60_000];

let running: Promise<void> | null = null;
let failures = 0;
let timer: ReturnType<typeof setTimeout> | null = null;
const waiting = new Set<string>();
const sentNow = new Map<string, ServerMessage>();

export function chatUserId(): string | null {
  const { status, user } = useSessionStore.getState();
  return status === 'signedIn' && (user?.role === 'student' || user?.role === 'researcher')
    ? user.id
    : null;
}

function canRetry(error: ApiError) {
  if (isOffline(error) || error.status === undefined || error.status >= 500) return true;
  return error.status === 401 || error.status === 429;
}

function delivered(message: OutboxMessage, saved: ServerMessage) {
  if (queryClient.getQueryData(message.queryKey)) {
    queryClient.setQueryData<MessagePages>(message.queryKey, (data) => withMessage(data, saved));
  }
  message.refresh?.forEach((queryKey) => void queryClient.invalidateQueries({ queryKey }));
  if (waiting.has(message.id)) sentNow.set(message.id, saved);
  removeFromOutbox(message.id);
}

async function run(owner: string) {
  for (;;) {
    const next = readOutbox().find((m) => m.ownerId === owner && !m.failed);
    if (!next) return;
    try {
      const body: SendMessageBody = { id: next.id, text: next.text };
      const { data } = await api.post<ServerMessage>(next.path, body);
      failures = 0;
      delivered(next, data);
    } catch (error) {
      const apiError = toApiError(error);
      if (canRetry(apiError)) {
        failures += 1;
        retryLater();
        return;
      }
      updateInOutbox(next.id, { failed: apiError.message });
    }
  }
}

function retryLater() {
  if (timer) clearTimeout(timer);
  timer = setTimeout(
    () => {
      timer = null;
      void flushOutbox();
    },
    RETRY_MS[Math.min(failures - 1, RETRY_MS.length - 1)]
  );
}

/** Sends waiting messages oldest first; stops when the phone can't reach the server. */
export function flushOutbox(): Promise<void> {
  const owner = chatUserId();
  if (!owner) return Promise.resolve();
  if (running) return running;
  if (timer) clearTimeout(timer);
  timer = null;
  running = run(owner).finally(() => {
    running = null;
  });
  return running;
}

/** Resolves with the saved message if it went out straight away. */
export async function sendFromPhone(
  message: Pick<OutboxMessage, 'path' | 'queryKey' | 'refresh' | 'text'>
): Promise<ServerMessage | undefined> {
  const ownerId = chatUserId();
  if (!ownerId) return undefined;
  const id = Crypto.randomUUID();
  waiting.add(id);
  addToOutbox({ ...message, id, ownerId, createdAt: new Date().toISOString() });
  await flushOutbox();
  const saved = sentNow.get(id);
  waiting.delete(id);
  sentNow.delete(id);
  return saved;
}

/** The server refused it, so it goes again with a fresh id. */
export function retryFromPhone(id: string) {
  const message = readOutbox().find((m) => m.id === id);
  if (!message) return;
  removeFromOutbox(id);
  addToOutbox({ ...message, id: Crypto.randomUUID(), failed: undefined });
  void flushOutbox();
}

export const discardFromPhone = removeFromOutbox;

/** Sends on sign-in, when the app comes back and when the live socket reconnects. */
export function startOutbox(owner: string): () => void {
  keepOutboxFor(owner);
  failures = 0;
  void flushOutbox();
  const subscription = AppState.addEventListener('change', (state) => {
    if (state === 'active') void flushOutbox();
  });
  const off = liveSocket.on('ready', () => void flushOutbox());
  return () => {
    subscription.remove();
    off();
    if (timer) clearTimeout(timer);
    timer = null;
  };
}

/** Sends what's waiting before signing out, for a few seconds at most. */
export async function flushOutboxBeforeSignOut(waitMs = 3_000) {
  await Promise.race([flushOutbox(), new Promise((resolve) => setTimeout(resolve, waitMs))]);
}
