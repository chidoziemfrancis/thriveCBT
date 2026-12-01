import { HttpStatus } from '@nestjs/common';

export const ALERT_ERRORS = {
  NOT_FOUND: {
    code: 'ALERT_NOT_FOUND',
    status: HttpStatus.NOT_FOUND,
    message: 'We couldn’t find that alert.',
  },
  ALREADY_HANDLED: {
    code: 'ALERT_ALREADY_HANDLED',
    status: HttpStatus.CONFLICT,
    message: 'This alert is already handled.',
  },
} as const;
