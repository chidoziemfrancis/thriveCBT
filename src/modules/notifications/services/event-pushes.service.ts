import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';

import {
  ALERT_RAISED,
  AlertRaisedEvent,
} from '../../../events/alert-requested.event.js';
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
    void this.notifier.notify(
      [to],
      toResearcher
        ? PUSH.messageForResearcher(thread.studentId)
        : PUSH.messageForStudent,
      'messages',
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

  @OnEvent(STUDENT_WITHDRAWN)
  async onWithdrawn({
    studentId,
    researcherId,
  }: StudentWithdrawnEvent): Promise<void> {
    if (researcherId) void this.notifier.notify([researcherId], PUSH.withdrawn);
    await this.repository.removeAllFor(studentId);
  }
}
