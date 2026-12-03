import { randomUUID } from 'node:crypto';

import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';

import {
  CHECK_IN_CHANGED,
  CheckInChangedEvent,
} from '../../../../events/check-in.events.js';
import { CallOutcome } from '../../../../generated/prisma/client.js';
import { FieldCipher } from '../../../../shared/crypto/field-cipher.js';
import { AppError } from '../../../../shared/errors/app-error.js';
import { CHECKIN_ERRORS } from '../../../../shared/errors/codes/checkins.errors.js';
import { COMMON_ERRORS } from '../../../../shared/errors/error-codes.js';
import { localDayAndMinutes } from '../../../../shared/time/local-time.js';
import { ResearcherSettingsService } from '../../../researcher/settings/services/researcher-settings.service.js';
import type {
  BookCheckIn,
  BookingResult,
  CallNoteBody,
  CheckInDto,
  CheckInRange,
  MoveCheckIn,
  PastCalls,
} from '../dto/check-in.dto.js';
import { CheckInsRepository } from '../repositories/check-ins.repository.js';

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;
const WEEK_MS = 7 * DAY_MS;
export const STUDY_WEEKS = 8;
/** The list shows the coming two weeks unless asked for another range, as in the app. */
const DEFAULT_RANGE_DAYS = 14;

type Row = Awaited<ReturnType<CheckInsRepository['findForResearcher']>> &
  object;

function toDto(row: NonNullable<Row>): CheckInDto {
  return {
    id: row.id,
    studentId: row.studentId,
    studentName: row.student.studentProfile?.name ?? null,
    startsAt: row.startsAt.toISOString(),
    durationMin: row.durationMin,
    note: row.note,
    weekly: row.seriesId !== null,
    noted: row.callNote !== null,
  };
}

const OUTCOME = {
  good: CallOutcome.GOOD,
  concerns: CallOutcome.CONCERNS,
} as const;

/**
 * Check-ins a researcher books with their own students. A booking must be in the future, inside
 * the researcher's working hours where they are, and must not overlap another call of theirs or
 * the student's. Weekly bookings repeat until the student's 8 weeks are over.
 */
@Injectable()
export class CheckInsService {
  constructor(
    private readonly repository: CheckInsRepository,
    private readonly settings: ResearcherSettingsService,
    private readonly cipher: FieldCipher,
    private readonly events: EventEmitter2,
  ) {}

  private async studyEnd(
    researcherId: string,
    studentId: string,
  ): Promise<Date> {
    const match = await this.repository.match(researcherId, studentId);
    if (!match) throw new AppError(COMMON_ERRORS.NOT_FOUND);
    const started = match.student.consents[0]?.agreedAt ?? match.assignedAt;
    return new Date(started.getTime() + STUDY_WEEKS * WEEK_MS);
  }

  private async checkSlot(
    researcherId: string,
    studentId: string,
    start: Date,
    durationMin: number,
    now: Date,
    exceptId?: string,
  ) {
    if (start.getTime() <= now.getTime())
      throw new AppError(CHECKIN_ERRORS.IN_PAST);
    const { hours, timeZone } = await this.settings.get(researcherId);
    const { day, minutes } = localDayAndMinutes(start, timeZone);
    const today = hours[day];
    if (
      !today?.on ||
      minutes < today.start ||
      minutes + durationMin > today.end
    ) {
      throw new AppError(CHECKIN_ERRORS.OUTSIDE_HOURS);
    }
    const end = new Date(start.getTime() + durationMin * MINUTE_MS);
    const clashes = await this.repository.overlapping(
      researcherId,
      studentId,
      start,
      end,
      exceptId,
    );
    if (clashes.length > 0) throw new AppError(CHECKIN_ERRORS.OVERLAP);
  }

  async book(
    researcherId: string,
    body: BookCheckIn,
    now = new Date(),
  ): Promise<BookingResult> {
    const end = await this.studyEnd(researcherId, body.studentId);
    const first = new Date(body.startsAt);
    const starts = [first];
    if (body.weekly) {
      for (
        let next = first.getTime() + WEEK_MS;
        next < end.getTime();
        next += WEEK_MS
      ) {
        starts.push(new Date(next));
      }
    }
    // Every week is checked, so a weekly booking is all or nothing.
    for (const start of starts) {
      await this.checkSlot(
        researcherId,
        body.studentId,
        start,
        body.durationMin,
        now,
      );
    }
    const seriesId = body.weekly ? randomUUID() : null;
    const rows = await this.repository.createMany(
      starts.map((startsAt) => ({
        researcherId,
        studentId: body.studentId,
        startsAt,
        durationMin: body.durationMin,
        note: body.note || null,
        seriesId,
      })),
    );
    this.events.emit(
      CHECK_IN_CHANGED,
      new CheckInChangedEvent(body.studentId, 'booked', rows.length),
    );
    return { items: rows.map(toDto) };
  }

  async list(
    researcherId: string,
    { from, to }: CheckInRange,
    now = new Date(),
  ) {
    const start = from ? new Date(from) : new Date(now.getTime() - DAY_MS);
    const end = to
      ? new Date(to)
      : new Date(now.getTime() + DEFAULT_RANGE_DAYS * DAY_MS);
    return {
      items: (
        await this.repository.forResearcher(researcherId, start, end)
      ).map(toDto),
    };
  }

  private async mine(researcherId: string, id: string) {
    const row = await this.repository.findForResearcher(researcherId, id);
    if (!row) throw new AppError(CHECKIN_ERRORS.NOT_FOUND);
    return row;
  }

  /** Moves one booking; the rest of its weekly series stays where it is. */
  async move(
    researcherId: string,
    id: string,
    body: MoveCheckIn,
    now = new Date(),
  ): Promise<CheckInDto> {
    const row = await this.mine(researcherId, id);
    const startsAt = body.startsAt ? new Date(body.startsAt) : undefined;
    if (startsAt) {
      await this.checkSlot(
        researcherId,
        row.studentId,
        startsAt,
        row.durationMin,
        now,
        id,
      );
    }
    const moved = await this.repository.update(id, {
      ...(startsAt ? { startsAt } : {}),
      ...(body.note !== undefined ? { note: body.note || null } : {}),
    });
    if (startsAt && startsAt.getTime() !== row.startsAt.getTime()) {
      this.events.emit(
        CHECK_IN_CHANGED,
        new CheckInChangedEvent(row.studentId, 'moved'),
      );
    }
    return toDto(moved);
  }

  async cancel(
    researcherId: string,
    id: string,
    now = new Date(),
  ): Promise<void> {
    const row = await this.mine(researcherId, id);
    if (row.startsAt.getTime() <= now.getTime())
      throw new AppError(CHECKIN_ERRORS.IN_PAST);
    await this.repository.cancel(id, now);
    this.events.emit(
      CHECK_IN_CHANGED,
      new CheckInChangedEvent(row.studentId, 'cancelled'),
    );
  }

  // Written up once the call has started; writing again replaces the note.
  async note(
    researcherId: string,
    id: string,
    body: CallNoteBody,
    now = new Date(),
  ): Promise<void> {
    const row = await this.mine(researcherId, id);
    if (row.startsAt.getTime() > now.getTime())
      throw new AppError(CHECKIN_ERRORS.NOT_OPEN);
    await this.repository.saveNote(id, {
      attended: body.attended,
      minutes: body.minutes,
      outcome: body.outcome ? OUTCOME[body.outcome] : null,
      note: body.note ? this.cipher.encrypt(body.note) : null,
    });
  }

  async pastCalls(
    researcherId: string,
    studentId: string,
    now = new Date(),
  ): Promise<PastCalls> {
    await this.studyEnd(researcherId, studentId);
    const rows = await this.repository.pastCalls(researcherId, studentId, now);
    const open = (value: string | null) =>
      value ? this.cipher.decrypt(value) : null;
    return {
      items: rows.map((row) => ({
        id: row.id,
        startsAt: row.startsAt.toISOString(),
        durationMin: row.durationMin,
        // Without a note, the video joins say whether the student came once the call is over.
        attended:
          row.callNote?.attended ??
          (row.studentJoinedAt
            ? true
            : row.startsAt.getTime() + row.durationMin * MINUTE_MS <=
                now.getTime()
              ? false
              : null),
        minutes: row.callNote?.minutes ?? null,
        feedback: row.feedback
          ? { rating: row.feedback.rating, note: open(row.feedback.note) }
          : null,
        researcherNote: row.callNote
          ? {
              outcome:
                row.callNote.outcome === CallOutcome.CONCERNS
                  ? 'concerns'
                  : row.callNote.outcome
                    ? 'good'
                    : null,
              text: open(row.callNote.note),
            }
          : null,
      })),
    };
  }
}
