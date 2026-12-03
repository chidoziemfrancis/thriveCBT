import { Injectable } from '@nestjs/common';

import { FieldCipher } from '../../../../shared/crypto/field-cipher.js';
import { AppError } from '../../../../shared/errors/app-error.js';
import { CHECKIN_ERRORS } from '../../../../shared/errors/codes/checkins.errors.js';
import type { CallFeedbackBody, MyCheckIns } from '../dto/my-check-ins.dto.js';
import { MyCheckInsRepository } from '../repositories/my-check-ins.repository.js';

/** A student's own check-ins: what's booked, and how a call felt afterwards (sent once). */
@Injectable()
export class MyCheckInsService {
  constructor(
    private readonly repository: MyCheckInsRepository,
    private readonly cipher: FieldCipher,
  ) {}

  async upcoming(studentId: string, now = new Date()): Promise<MyCheckIns> {
    const rows = await this.repository.upcoming(studentId, now);
    return {
      items: rows.map((row) => ({
        id: row.id,
        startsAt: row.startsAt.toISOString(),
        durationMin: row.durationMin,
        note: row.note,
      })),
    };
  }

  async feedback(
    studentId: string,
    id: string,
    body: CallFeedbackBody,
    now = new Date(),
  ): Promise<void> {
    const row = await this.repository.find(studentId, id);
    if (!row) throw new AppError(CHECKIN_ERRORS.NOT_FOUND);
    if (row.startsAt.getTime() > now.getTime())
      throw new AppError(CHECKIN_ERRORS.NOT_OPEN);
    if (row.feedback) throw new AppError(CHECKIN_ERRORS.FEEDBACK_ALREADY_SENT);
    await this.repository.addFeedback(id, {
      rating: body.rating,
      note: body.note ? this.cipher.encrypt(body.note) : null,
      callSeconds: body.callSeconds,
    });
  }
}
