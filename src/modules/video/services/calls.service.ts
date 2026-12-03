import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';

import { CALL_JOINED, CallJoinedEvent } from '../../../events/call.events.js';
import { VideoService } from '../../../integrations/video/video.service.js';
import { AppError } from '../../../shared/errors/app-error.js';
import { CHECKIN_ERRORS } from '../../../shared/errors/codes/checkins.errors.js';
import type { CallJoin } from '../dto/join.dto.js';
import {
  CallsRepository,
  type CallSide,
} from '../repositories/calls.repository.js';

const MINUTE_MS = 60_000;
/** Join opens 10 minutes early, as in the app. */
export const JOIN_EARLY_MIN = 10;
/** A call can run over; the room closes this long after the booked end. */
const OVERRUN_MIN = 30;

/** Joining a check-in's video call: only its own researcher and student, only around its time. */
@Injectable()
export class CallsService {
  constructor(
    private readonly repository: CallsRepository,
    private readonly video: VideoService,
    private readonly events: EventEmitter2,
  ) {}

  async join(
    userId: string,
    side: CallSide,
    id: string,
    now = new Date(),
  ): Promise<CallJoin> {
    const call = await this.repository.find(id);
    const mine =
      side === 'student'
        ? call?.studentId === userId
        : call?.researcherId === userId;
    if (!call || !mine || call.cancelledAt)
      throw new AppError(CHECKIN_ERRORS.NOT_FOUND);

    const opens = new Date(
      call.startsAt.getTime() - JOIN_EARLY_MIN * MINUTE_MS,
    );
    const ends = new Date(
      call.startsAt.getTime() + call.durationMin * MINUTE_MS,
    );
    if (now < opens) throw new AppError(CHECKIN_ERRORS.NOT_OPEN);
    if (now >= ends) throw new AppError(CHECKIN_ERRORS.ENDED);

    const expiresAt = new Date(ends.getTime() + OVERRUN_MIN * MINUTE_MS);
    const { roomUrl, token } = await this.video.join({
      room: `checkin-${call.id}`,
      userId,
      owner: side === 'researcher',
      notBefore: opens,
      expiresAt,
    });
    const first = await this.repository.markJoined(call.id, side, now);
    const otherJoined =
      side === 'student'
        ? call.researcherJoinedAt !== null
        : call.studentJoinedAt !== null;
    this.events.emit(
      CALL_JOINED,
      new CallJoinedEvent(
        call.id,
        call.studentId,
        call.researcherId,
        side,
        otherJoined,
        first,
      ),
    );
    return { roomUrl, token, expiresAt: expiresAt.toISOString() };
  }
}
