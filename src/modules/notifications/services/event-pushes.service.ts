import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';

import {
  ALERT_ESCALATED,
  ALERT_RAISED,
  AlertEscalatedEvent,
  AlertRaisedEvent,
} from '../../../events/alert-requested.event.js';
import { CALL_JOINED, CallJoinedEvent } from '../../../events/call.events.js';
import {
  CHAT_MESSAGE_SAVED,
  ChatMessageSavedEvent,
} from '../../../events/chat.events.js';
import {
  CHECK_IN_CHANGED,
  CheckInChangedEvent,
} from '../../../events/check-in.events.js';
import {
  STUDENT_ASSIGNED,
  StudentAssignedEvent,
} from '../../../events/student-assigned.event.js';
import {
  STUDENT_WITHDRAWN,
  StudentWithdrawnEvent,
} from '../../../events/withdrawal.events.js';
import { LiveConnectionsService } from '../../live/services/live-connections.service.js';
import { PUSH } from '../constants/push-texts.js';
import { PushRepository } from '../repositories/push.repository.js';
import { NotifierService } from './notifier.service.js';

const MESSAGE_PUSH_GAP_MS = 5 * 60_000;

// Not awaited, so a slow push never holds up the request that caused it.
@Injectable()
export class EventPushesService {
  constructor(
    private readonly notifier: NotifierService,
    private readonly repository: PushRepository,
    private readonly live: LiveConnectionsService,
  ) {}

  @OnEvent(STUDENT_ASSIGNED)
  onAssigned({ studentId, researcherId }: StudentAssignedEvent): void {
    void this.notifier.notify([studentId], PUSH.matched);
    void this.notifier.notify([researcherId], PUSH.newStudent);
  }

  @OnEvent(CHAT_MESSAGE_SAVED)
  onMessage({ thread, message }: ChatMessageSavedEvent): void {
    const toResearcher = message.from === 'student';
    const to = toResearcher ? thread.researcherId : thread.studentId;
    // The app is open and showing it live already.
    if (this.live.isOnline(to)) return;
    void this.pushMessage(to, toResearcher, thread.studentId);
  }

  // At most one push per thread every few minutes, so a burst of messages buzzes once.
  private async pushMessage(
    to: string,
    toResearcher: boolean,
    studentId: string,
    now = new Date(),
  ): Promise<void> {
    const role = toResearcher ? 'researcher' : 'student';
    try {
      const [inThread, badge] = await Promise.all([
        this.repository.unreadFor(to, role, studentId),
        this.repository.unreadFor(to, role),
      ]);
      const slot = Math.floor(now.getTime() / MESSAGE_PUSH_GAP_MS);
      const push = toResearcher
        ? PUSH.messageForResearcher(studentId, inThread)
        : PUSH.messageForStudent(inThread);
      await this.notifier.notifyOnce(
        to,
        `message:${studentId}:${slot}`,
        { ...push, badge },
        'messages',
        now,
      );
    } catch {
      // NotifierService logs send failures; a failed count just means no push this time.
    }
  }

  // The app shows its own call screen when it's open, through the live connection.
  @OnEvent(CALL_JOINED)
  onCallJoined(event: CallJoinedEvent): void {
    if (!event.first || event.otherJoined) return;
    const to = event.by === 'researcher' ? event.studentId : event.researcherId;
    if (this.live.isOnline(to)) return;
    if (event.by === 'researcher')
      void this.notifier.notify([to], PUSH.callStarted(event.checkInId));
    else
      void this.notifier.notify(
        [to],
        PUSH.studentWaiting(event.checkInId),
        'calls',
      );
  }

  @OnEvent(CHECK_IN_CHANGED)
  onCheckIn({ studentId, change, count }: CheckInChangedEvent): void {
    void this.notifier.notify(
      [studentId],
      PUSH.checkIn(change, count),
      'checkIns',
    );
  }

  @OnEvent(ALERT_RAISED)
  onAlert({ researcherId, urgent }: AlertRaisedEvent): void {
    void this.notifier.notify(
      [researcherId],
      urgent ? PUSH.urgentAlert : PUSH.alert,
    );
  }

  @OnEvent(ALERT_ESCALATED)
  onEscalated({ researcherId }: AlertEscalatedEvent): void {
    void this.notifier.notify([researcherId], PUSH.alertStillWaiting);
  }

  @OnEvent(STUDENT_WITHDRAWN)
  async onWithdrawn({
    studentId,
    researcherId,
  }: StudentWithdrawnEvent): Promise<void> {
    if (researcherId) void this.notifier.notify([researcherId], PUSH.withdrawn);
    await this.repository.removeAllFor(studentId);
  }
}
