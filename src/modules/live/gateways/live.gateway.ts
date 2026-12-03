import type { IncomingMessage } from 'node:http';

import { Logger, type OnModuleDestroy } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { SkipThrottle } from '@nestjs/throttler';
import {
  ConnectedSocket,
  MessageBody,
  type OnGatewayConnection,
  type OnGatewayDisconnect,
  type OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
} from '@nestjs/websockets';

import {
  CHAT_MESSAGE_SAVED,
  CHAT_READ,
  type ChatMessageSavedEvent,
  type ChatReadEvent,
} from '../../../events/chat.events.js';
import {
  CALL_JOINED,
  type CallJoinedEvent,
} from '../../../events/call.events.js';
import { Public } from '../../../shared/decorators/public.decorator.js';
import { MessagesRepository } from '../../chat/repositories/messages.repository.js';
import { typingSchema } from '../dto/live.dto.js';
import { LiveAuthService } from '../services/live-auth.service.js';
import {
  LiveConnectionsService,
  type LiveSocket,
} from '../services/live-connections.service.js';

const PING_MS = 30_000;
const CLOSE_UNAUTHORISED = 4401;

/**
 * Pushes chat events to whoever is connected. Messages are still sent over HTTP, so a dropped
 * connection never loses one; this only makes them arrive at once.
 */
// Signed in when the socket connects; the HTTP guards can't read socket frames.
@Public()
@SkipThrottle()
@WebSocketGateway({ path: '/v1/live' })
export class LiveGateway
  implements
    OnGatewayInit,
    OnGatewayConnection,
    OnGatewayDisconnect,
    OnModuleDestroy
{
  private readonly logger = new Logger(LiveGateway.name);
  private ping?: NodeJS.Timeout;

  constructor(
    private readonly auth: LiveAuthService,
    private readonly connections: LiveConnectionsService,
    private readonly chat: MessagesRepository,
  ) {}

  afterInit(): void {
    // Drops phones that went away without closing, e.g. lost signal.
    this.ping = setInterval(() => {
      for (const socket of this.connections.all()) {
        if (socket.alive === false) {
          socket.terminate();
          continue;
        }
        socket.alive = false;
        socket.ping();
      }
    }, PING_MS);
    this.ping.unref();
  }

  onModuleDestroy(): void {
    clearInterval(this.ping);
  }

  async handleConnection(
    socket: LiveSocket,
    request: IncomingMessage,
  ): Promise<void> {
    const user = await this.auth.authenticate(request);
    if (!user) {
      socket.close(CLOSE_UNAUTHORISED, 'Please log in again.');
      return;
    }
    socket.alive = true;
    socket.on('pong', () => {
      socket.alive = true;
    });
    this.connections.add(socket, user);
    socket.send(JSON.stringify({ event: 'ready', data: { userId: user.id } }));
  }

  handleDisconnect(socket: LiveSocket): void {
    this.connections.remove(socket);
  }

  @SubscribeMessage('typing')
  async typing(
    @ConnectedSocket() socket: LiveSocket,
    @MessageBody() body: unknown,
  ): Promise<void> {
    const user = socket.user;
    const parsed = typingSchema.safeParse(body ?? {});
    if (!user || !parsed.success) return;
    try {
      if (user.role === 'student') {
        const researcherId = await this.chat.researcherOf(user.id);
        if (researcherId) {
          this.connections.send([researcherId], 'typing', {
            studentId: user.id,
            from: 'student',
          });
        }
      } else if (user.role === 'researcher' && parsed.data.studentId) {
        const { studentId } = parsed.data;
        if (await this.chat.isMatched(user.id, studentId)) {
          this.connections.send([studentId], 'typing', {
            studentId,
            from: 'researcher',
          });
        }
      }
    } catch (error) {
      this.logger.warn({ err: error }, 'Typing signal failed');
    }
  }

  @OnEvent(CHAT_MESSAGE_SAVED)
  messageSaved({ thread, message }: ChatMessageSavedEvent): void {
    this.connections.send([thread.studentId, thread.researcherId], 'message', {
      studentId: thread.studentId,
      message,
    });
  }

  @OnEvent(CALL_JOINED)
  callJoined({
    checkInId,
    studentId,
    researcherId,
    by,
  }: CallJoinedEvent): void {
    this.connections.send(
      [by === 'student' ? researcherId : studentId],
      'call',
      {
        checkInId,
        by,
      },
    );
  }

  @OnEvent(CHAT_READ)
  read({ thread, reader, upTo, readAt }: ChatReadEvent): void {
    this.connections.send([thread.studentId, thread.researcherId], 'read', {
      studentId: thread.studentId,
      reader,
      upTo,
      readAt,
    });
  }
}
