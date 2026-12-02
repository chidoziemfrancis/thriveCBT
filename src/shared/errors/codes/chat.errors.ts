import { HttpStatus } from '@nestjs/common';

export const CHAT_ERRORS = {
  MESSAGE_TOO_LONG: {
    code: 'MESSAGE_TOO_LONG',
    status: HttpStatus.BAD_REQUEST,
    message: 'That message is too long. Keep it under 2,000 characters.',
  },
  MESSAGE_NOT_FOUND: {
    code: 'MESSAGE_NOT_FOUND',
    status: HttpStatus.NOT_FOUND,
    message: 'We couldn’t find that message.',
  },
  MESSAGE_ID_TAKEN: {
    code: 'MESSAGE_ID_TAKEN',
    status: HttpStatus.CONFLICT,
    message: 'That message id is already used.',
  },
  NO_RESEARCHER: {
    code: 'CHAT_NO_RESEARCHER',
    status: HttpStatus.CONFLICT,
    message: 'You can message once you’re matched with a researcher.',
  },
} as const;
