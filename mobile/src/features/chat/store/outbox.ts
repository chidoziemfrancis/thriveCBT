import { useMemo } from 'react';

import { createStore } from '@/lib/createStore';

/** A message typed on this phone that the server hasn't saved yet. */
export type OutboxMessage = {
  id: string;
  /** The account that typed it; only that account sends or sees it. */
  ownerId: string;
  path: string;
  queryKey: readonly unknown[];
  /** Other queries to refresh once it's sent. */
  refresh?: (readonly unknown[])[];
  text: string;
  createdAt: string;
  /** Why the server refused it; it then waits for the sender to try again or delete it. */
  failed?: string;
};

const store = createStore<OutboxMessage[]>('chat_outbox', []);

export const readOutbox = store.get;

export function addToOutbox(message: OutboxMessage) {
  store.set([...store.get().filter((m) => m.id !== message.id), message]);
}

export function removeFromOutbox(id: string) {
  store.set(store.get().filter((m) => m.id !== id));
}

export function updateInOutbox(id: string, change: Partial<OutboxMessage>) {
  store.set(store.get().map((m) => (m.id === id ? { ...m, ...change } : m)));
}

export function keepOutboxFor(ownerId: string) {
  const mine = store.get().filter((m) => m.ownerId === ownerId);
  if (mine.length !== store.get().length) store.set(mine);
}

export function useOutbox(ownerId: string | null, queryKey: readonly unknown[]): OutboxMessage[] {
  const all = store.useValue();
  const key = JSON.stringify(queryKey);
  return useMemo(
    () => all.filter((m) => m.ownerId === ownerId && JSON.stringify(m.queryKey) === key),
    [all, ownerId, key]
  );
}
