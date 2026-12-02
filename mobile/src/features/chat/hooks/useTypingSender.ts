import { useRef } from 'react';

import { liveSocket } from '@/lib/live/liveSocket';

const EVERY_MS = 3_000;

export function useTypingSender(data: { studentId?: string }) {
  const last = useRef(0);
  return () => {
    const now = Date.now();
    if (now - last.current < EVERY_MS) return;
    last.current = now;
    liveSocket.send('typing', data);
  };
}
