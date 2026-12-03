import { useSyncExternalStore } from 'react';

const SHOW_MS = 4_000;

const timers = new Map<string, ReturnType<typeof setTimeout>>();
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

export function markTyping(key: string) {
  const had = timers.has(key);
  clearTimeout(timers.get(key));
  timers.set(
    key,
    setTimeout(() => clearTyping(key), SHOW_MS)
  );
  if (!had) notify();
}

export function clearTyping(key: string) {
  const timer = timers.get(key);
  if (!timer) return;
  clearTimeout(timer);
  timers.delete(key);
  notify();
}

export function useTyping(key: string): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    () => timers.has(key)
  );
}
