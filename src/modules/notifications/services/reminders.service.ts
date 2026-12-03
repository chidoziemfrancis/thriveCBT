import { Injectable } from '@nestjs/common';

import {
  daysBetween,
  localDate,
  localDayAndMinutes,
} from '../../../shared/time/local-time.js';
import { MessageSender } from '../../../generated/prisma/client.js';
import { ResearcherSettingsService } from '../../researcher/settings/services/researcher-settings.service.js';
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
/** Days after a session opens before a gentle nudge if it isn't finished. */
const SESSION_NUDGE_DAY = 3;
const UNANSWERED_HOURS = 24;
/** A student who hasn't joined this long after the start, with the researcher there, missed it. */
const MISSED_AFTER_MIN = 15;
/** Feedback is asked for a few minutes after the booked end, and not after a day. */
const FEEDBACK_AFTER_MIN = 5;
const FEEDBACK_WITHIN_HOURS = 24;
const LONGEST_CALL_MIN = 90;
// Older threads are left alone, so a researcher isn't reminded of something long settled.
const UNANSWERED_WITHIN_DAYS = 7;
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
    private readonly settings: ResearcherSettingsService,
  ) {}

  async sendDue(now = new Date()): Promise<void> {
    await this.studentReminders(now);
    await this.finalPhq9(now);
    await this.checkIns(now);
    await this.unanswered(now);
    await this.afterCalls(now);
  }

  private async afterCalls(now: Date) {
    const ago = (min: number) => new Date(now.getTime() - min * MINUTE_MS);
    const calls = await this.repository.callsStarted(
      ago(FEEDBACK_WITHIN_HOURS * 60 + LONGEST_CALL_MIN),
      ago(MISSED_AFTER_MIN),
    );
    for (const call of calls) {
      const ended = call.startsAt.getTime() + call.durationMin * MINUTE_MS;
      if (!call.studentJoinedAt) {
        // Only when the researcher was there, so a call neither joined isn't blamed on the student.
        if (
          call.researcherJoinedAt &&
          ended > ago(FEEDBACK_WITHIN_HOURS * 60).getTime()
        )
          await this.notifier.notifyOnce(
            call.studentId,
            `check-in-missed:${call.id}`,
            PUSH.missedCheckIn,
            'checkIns',
            now,
          );
        continue;
      }
      const sinceEnd = (now.getTime() - ended) / MINUTE_MS;
      if (
        !call.feedback &&
        sinceEnd >= FEEDBACK_AFTER_MIN &&
        sinceEnd < FEEDBACK_WITHIN_HOURS * 60
      )
        await this.notifier.notifyOnce(
          call.studentId,
          `check-in-feedback:${call.id}`,
          PUSH.callFeedback(call.id),
          'checkIns',
          now,
        );
    }
  }

  private async studentReminders(now: Date) {
    const students = await this.repository.studentsToRemind();
    const ids = students.map((s) => s.id);
    const lastMoods = await this.repository.lastMoods(ids);
    const finished = await this.repository.finishedSessions(ids);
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
      const daytime = minutes >= DAY_START_MIN && minutes < DAY_END_MIN;
      const thisWeek = Math.floor(days / 7) + 1;
      if (
        profile.notifySessions &&
        daytime &&
        days % 7 === SESSION_NUDGE_DAY &&
        thisWeek <= FINAL_SESSION &&
        !finished.get(student.id)?.has(thisWeek)
      ) {
        await this.notifier.notifyOnce(
          student.id,
          `session-nudge:${thisWeek}`,
          PUSH.sessionWaiting(thisWeek),
          'sessions',
          now,
        );
      }
      const session = days / 7 + 1;
      if (
        profile.notifySessions &&
        days > 0 &&
        days % 7 === 0 &&
        session <= FINAL_SESSION &&
        daytime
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

  // Sent during the researcher's working hours, and one push however many students are waiting.
  private async unanswered(now: Date) {
    const threads = await this.repository.newestMessages(
      new Date(now.getTime() - UNANSWERED_WITHIN_DAYS * DAY_MS),
    );
    const cutoff = now.getTime() - UNANSWERED_HOURS * 60 * MINUTE_MS;
    const waiting = new Map<string, { id: string; studentId: string }[]>();
    for (const m of threads) {
      if (m.sender !== MessageSender.STUDENT || m.sentAt.getTime() > cutoff)
        continue;
      waiting.set(m.researcherId, [...(waiting.get(m.researcherId) ?? []), m]);
    }
    for (const [researcherId, messages] of waiting) {
      if (!(await this.inWorkingHours(researcherId, now))) continue;
      if (
        (await this.repository.wanting([researcherId], 'messages')).length === 0
      )
        continue;
      const fresh: string[] = [];
      for (const m of messages) {
        if (
          await this.repository.claim(researcherId, `unanswered:${m.id}`, now)
        )
          fresh.push(m.studentId);
      }
      if (fresh.length > 0)
        await this.notifier.notify([researcherId], PUSH.unanswered(fresh));
    }
  }

  private async inWorkingHours(researcherId: string, now: Date) {
    const { hours, timeZone } = await this.settings.get(researcherId);
    const { day, minutes } = localDayAndMinutes(now, timeZone);
    const today = hours[day];
    return Boolean(today?.on && minutes >= today.start && minutes < today.end);
  }
}
