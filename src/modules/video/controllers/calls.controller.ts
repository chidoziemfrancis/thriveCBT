import { Controller, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '../../../shared/decorators/current-user.decorator.js';
import { Roles } from '../../../shared/decorators/roles.decorator.js';
import { StudyData } from '../../../shared/decorators/study-data.decorator.js';
import { CHECKIN_ERRORS } from '../../../shared/errors/codes/checkins.errors.js';
import { STUDY_ERRORS } from '../../../shared/errors/codes/study.errors.js';
import { VIDEO_ERRORS } from '../../../shared/errors/codes/video.errors.js';
import { COMMON_ERRORS } from '../../../shared/errors/error-codes.js';
import {
  ApiErrors,
  ApiZodResponse,
} from '../../../shared/openapi/zod-openapi.js';
import { ZodValidationPipe } from '../../../shared/pipes/zod-validation.pipe.js';
import type { AuthUser } from '../../../shared/types/auth-user.js';
import { checkInIdParamsSchema } from '../../checkins/bookings/dto/check-in.dto.js';
import { type CallJoin, callJoinSchema } from '../dto/join.dto.js';
import { CallsService } from '../services/calls.service.js';

const JOIN_ERRORS = [
  CHECKIN_ERRORS.NOT_FOUND,
  CHECKIN_ERRORS.NOT_OPEN,
  CHECKIN_ERRORS.ENDED,
  VIDEO_ERRORS.UNAVAILABLE,
  COMMON_ERRORS.UNAUTHENTICATED,
  COMMON_ERRORS.FORBIDDEN,
];
const idPipe = new ZodValidationPipe(
  checkInIdParamsSchema,
  CHECKIN_ERRORS.NOT_FOUND,
);

@ApiTags('check-ins')
@ApiBearerAuth()
@Roles('student')
@StudyData()
@Controller('me/check-ins')
export class MyCallsController {
  constructor(private readonly calls: CallsService) {}

  @Post(':id/join')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: 'joinMyCheckIn',
    summary:
      'Join the video call, from 10 minutes before the start until the booked end',
  })
  @ApiZodResponse(200, callJoinSchema, 'Where and how to join')
  @ApiErrors(
    ...JOIN_ERRORS,
    STUDY_ERRORS.CONSENT_REQUIRED,
    STUDY_ERRORS.WITHDRAWN,
  )
  join(
    @CurrentUser() user: AuthUser,
    @Param(idPipe) { id }: { id: string },
  ): Promise<CallJoin> {
    return this.calls.join(user.id, 'student', id);
  }
}

@ApiTags('check-ins')
@ApiBearerAuth()
@Roles('researcher')
@Controller('researcher/check-ins')
export class ResearcherCallsController {
  constructor(private readonly calls: CallsService) {}

  @Post(':id/join')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: 'joinCheckIn',
    summary: 'Start or rejoin the video call with the student',
  })
  @ApiZodResponse(200, callJoinSchema, 'Where and how to join')
  @ApiErrors(...JOIN_ERRORS)
  join(
    @CurrentUser() user: AuthUser,
    @Param(idPipe) { id }: { id: string },
  ): Promise<CallJoin> {
    return this.calls.join(user.id, 'researcher', id);
  }
}
