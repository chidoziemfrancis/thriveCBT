import { Injectable } from '@nestjs/common';

import {
  daysBetween,
  localDate,
  localDayAndMinutes,
} from '../../../shared/time/local-time.js';
import { FINAL_SESSION } from '../../sessions/services/sessions.service.js';
import { PUSH } from '../constants/push-texts.js';
import { PushRepository } from '../repositories/push.repository.js';
import { NotifierService } from './notifier.service.js';

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;
/** A reminder missed by a late run still goes within this many minutes of its time. */
const MOOD_WINDOW_MIN = 30;
/** Session and final PHQ-9 pushes only go out in the daytime where the student is. */
const DAY_START_MIN = 9 * 60;
const DAY_END_MIN = 21 * 60;
const FINAL_PHQ9_WITHIN_DAYS = 14;
const SOON_MIN = 60;
/** Join opens 10 minutes before, as in the app. */
const JOIN_EARLY_MIN = 10;
/** Runs every 5 minutes, so a 10-minute window is never skipped. */
const RUN_WINDOW_MIN = 10;

function minutesOf(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

/** Reminders that depend on the time, sent once each by the job that runs every few minutes. */
@Injectable()
export class RemindersService {
  constructor(
    private readonly repository: PushRepository,
    private readonly notifier: NotifierService,
  ) {}

  async sendDue(now = new Date()): Promise<void> {
    await this.studentReminders(now);
    await this.finalPhq9(now);
    await this.checkIns(now);
  }

  private async studentReminders(now: Date) {
    const students = await this.repository.studentsToRemind();
    const lastMoods = await this.repository.lastMoods(
      students.map((s) => s.id),
    );
    for (const student of students) {
      const profile = student.studentProfile;
      const started = student.consents[0]?.agreedAt;
      if (!profile || !started) continue;
      const zone = profile.timeZone;
      const today = localDate(now, zone);
      const { minutes } = localDayAndMinutes(now, zone);

      const remindAt = minutesOf(profile.moodReminderTime);
      const lastMood = lastMoods.get(student.id);
      if (
        profile.notifyMood &&
        minutes >= remindAt &&
        minutes < remindAt + MOOD_WINDOW_MIN &&
        !(lastMood && localDate(lastMood, zone) === today)
      ) {
        await this.notifier.notifyOnce(
          student.id,
          `mood:${today}`,
          PUSH.mood,
          'mood',
          now,
        );
      }

      // Each session opens on the weekday the study started, one week apart.
      const days = daysBetween(localDate(started, zone), today);
      const session = days / 7 + 1;
      if (
        profile.notifySessions &&
        days > 0 &&
        days % 7 === 0 &&
        session <= FINAL_SESSION &&
        minutes >= DAY_START_MIN &&
        minutes < DAY_END_MIN
      ) {
        await this.notifier.notifyOnce(
          student.id,
          `session:${session}`,
          PUSH.sessionOpen(session),
          'sessions',
          now,
        );
      }
    }
  }

  private async finalPhq9(now: Date) {
    const due = await this.repository.finalPhq9Due(
      FINAL_SESSION,
      new Date(now.getTime() - FINAL_PHQ9_WITHIN_DAYS * DAY_MS),
    );
    for (const studentId of due) {
      await this.notifier.notifyOnce(
        studentId,
        'final-phq9',
        PUSH.finalPhq9,
        undefined,
        now,
      );
    }
  }

  private async checkIns(now: Date) {
    const at = (min: number) => new Date(now.getTime() + min * MINUTE_MS);
    const soon = await this.repository.checkInsStarting(
      at(SOON_MIN - RUN_WINDOW_MIN),
      at(SOON_MIN),
    );
    for (const call of soon) {
      await this.notifier.notifyOnce(
        call.studentId,
        `check-in-soon:${call.id}:${call.startsAt.getTime()}`,
        PUSH.checkInSoon,
        'checkIns',
        now,
      );
    }
    const opening = await this.repository.checkInsStarting(
      now,
      at(JOIN_EARLY_MIN),
    );
    for (const call of opening) {
      const key = `check-in-open:${call.id}:${call.startsAt.getTime()}`;
      await this.notifier.notifyOnce(
        call.studentId,
        key,
        PUSH.checkInOpen,
        'checkIns',
        now,
      );
      await this.notifier.notifyOnce(
        call.researcherId,
        key,
        PUSH.callOpen,
        'calls',
        now,
      );
    }
  }
}
