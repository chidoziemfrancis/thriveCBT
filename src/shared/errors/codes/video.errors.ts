import { HttpStatus } from '@nestjs/common';

export const VIDEO_ERRORS = {
  UNAVAILABLE: {
    code: 'VIDEO_UNAVAILABLE',
    status: HttpStatus.SERVICE_UNAVAILABLE,
    message:
      'We couldn’t start the video call just now. Please try again in a moment.',
  },
} as const;
