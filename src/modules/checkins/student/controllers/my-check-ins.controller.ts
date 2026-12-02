import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

import { CurrentUser } from '../../../../shared/decorators/current-user.decorator.js';
import { Roles } from '../../../../shared/decorators/roles.decorator.js';
import { StudyData } from '../../../../shared/decorators/study-data.decorator.js';
import { CHECKIN_ERRORS } from '../../../../shared/errors/codes/checkins.errors.js';
import { STUDY_ERRORS } from '../../../../shared/errors/codes/study.errors.js';
import { COMMON_ERRORS } from '../../../../shared/errors/error-codes.js';
import {
  ApiErrors,
  ApiZodBody,
  ApiZodResponse,
} from '../../../../shared/openapi/zod-openapi.js';
import { ZodValidationPipe } from '../../../../shared/pipes/zod-validation.pipe.js';
import type { AuthUser } from '../../../../shared/types/auth-user.js';
import { checkInIdParamsSchema } from '../../bookings/dto/check-in.dto.js';
import {
  type CallFeedbackBody,
  callFeedbackSchema,
  type MyCheckIns,
  myCheckInsSchema,
} from '../dto/my-check-ins.dto.js';
import { MyCheckInsService } from '../services/my-check-ins.service.js';

const ACCESS = [
  STUDY_ERRORS.CONSENT_REQUIRED,
  STUDY_ERRORS.WITHDRAWN,
  COMMON_ERRORS.UNAUTHENTICATED,
  COMMON_ERRORS.FORBIDDEN,
];

@ApiTags('check-ins')
@ApiBearerAuth()
@Roles('student')
@StudyData()
@Controller('me/check-ins')
export class MyCheckInsController {
  constructor(private readonly checkIns: MyCheckInsService) {}

  @Get()
  @ApiOperation({
    operationId: 'listMyCheckIns',
    summary: 'The student’s check-ins that haven’t finished yet, soonest first',
  })
  @ApiZodResponse(200, myCheckInsSchema, 'Upcoming check-ins')
  @ApiErrors(...ACCESS)
  upcoming(@CurrentUser() user: AuthUser): Promise<MyCheckIns> {
    return this.checkIns.upcoming(user.id);
  }

  @Post(':id/feedback')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    operationId: 'sendCallFeedback',
    summary: 'How the call felt, sent once afterwards',
  })
  @ApiZodBody(callFeedbackSchema)
  @ApiResponse({ status: 204, description: 'Saved' })
  @ApiErrors(
    COMMON_ERRORS.VALIDATION_FAILED,
    CHECKIN_ERRORS.NOT_FOUND,
    CHECKIN_ERRORS.NOT_OPEN,
    CHECKIN_ERRORS.FEEDBACK_ALREADY_SENT,
    ...ACCESS,
  )
  feedback(
    @CurrentUser() user: AuthUser,
    @Param(
      new ZodValidationPipe(checkInIdParamsSchema, CHECKIN_ERRORS.NOT_FOUND),
    )
    { id }: { id: string },
    @Body(new ZodValidationPipe(callFeedbackSchema)) body: CallFeedbackBody,
  ): Promise<void> {
    return this.checkIns.feedback(user.id, id, body);
  }
}
