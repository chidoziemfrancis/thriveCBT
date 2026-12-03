import { Injectable } from '@nestjs/common';
import { WebSocket } from 'ws';

import type { AuthUser } from '../../../shared/types/auth-user.js';

export type LiveSocket = WebSocket & { user?: AuthUser; alive?: boolean };

// One person can be connected from several phones at once.
@Injectable()
export class LiveConnectionsService {
  private readonly sockets = new Map<string, Set<LiveSocket>>();

  add(socket: LiveSocket, user: AuthUser): void {
    socket.user = user;
    const set = this.sockets.get(user.id) ?? new Set<LiveSocket>();
    set.add(socket);
    this.sockets.set(user.id, set);
  }

  remove(socket: LiveSocket): void {
    const id = socket.user?.id;
    if (!id) return;
    const set = this.sockets.get(id);
    set?.delete(socket);
    if (set?.size === 0) this.sockets.delete(id);
  }

  send(userIds: string[], event: string, data: unknown): void {
    const frame = JSON.stringify({ event, data });
    for (const id of new Set(userIds)) {
      for (const socket of this.sockets.get(id) ?? []) {
        if (socket.readyState === WebSocket.OPEN) socket.send(frame);
      }
    }
  }

  isOnline(userId: string): boolean {
    return (this.sockets.get(userId)?.size ?? 0) > 0;
  }

  all(): LiveSocket[] {
    return [...this.sockets.values()].flatMap((set) => [...set]);
  }
}
