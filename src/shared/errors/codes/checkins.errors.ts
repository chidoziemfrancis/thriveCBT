import { HttpStatus } from '@nestjs/common';

export const CHECKIN_ERRORS = {
  NOT_FOUND: {
    code: 'CHECKIN_NOT_FOUND',
    status: HttpStatus.NOT_FOUND,
    message: 'We couldn’t find that check-in.',
  },
  OUTSIDE_HOURS: {
    code: 'CHECKIN_OUTSIDE_HOURS',
    status: HttpStatus.CONFLICT,
    message: 'That time is outside your working hours.',
  },
  OVERLAP: {
    code: 'CHECKIN_OVERLAP',
    status: HttpStatus.CONFLICT,
    message: 'That time overlaps another check-in.',
  },
  IN_PAST: {
    code: 'CHECKIN_IN_PAST',
    status: HttpStatus.BAD_REQUEST,
    message: 'That time has already passed.',
  },
  NOT_OPEN: {
    code: 'CHECKIN_NOT_OPEN',
    status: HttpStatus.CONFLICT,
    message: 'This check-in hasn’t started yet.',
  },
  ENDED: {
    code: 'CHECKIN_ENDED',
    status: HttpStatus.CONFLICT,
    message: 'This check-in has already finished.',
  },
  FEEDBACK_ALREADY_SENT: {
    code: 'FEEDBACK_ALREADY_SENT',
    status: HttpStatus.CONFLICT,
    message: 'You’ve already shared how this call went.',
  },
} as const;
