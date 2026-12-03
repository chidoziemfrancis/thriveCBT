import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

import { CurrentUser } from '../../../../shared/decorators/current-user.decorator.js';
import { Roles } from '../../../../shared/decorators/roles.decorator.js';
import { CHECKIN_ERRORS } from '../../../../shared/errors/codes/checkins.errors.js';
import { COMMON_ERRORS } from '../../../../shared/errors/error-codes.js';
import {
  ApiErrors,
  ApiZodBody,
  ApiZodResponse,
} from '../../../../shared/openapi/zod-openapi.js';
import { ZodValidationPipe } from '../../../../shared/pipes/zod-validation.pipe.js';
import type { AuthUser } from '../../../../shared/types/auth-user.js';
import {
  type BookCheckIn,
  bookCheckInSchema,
  type BookingResult,
  bookingResultSchema,
  type CallNoteBody,
  callNoteSchema,
  checkInIdParamsSchema,
  type CheckInDto,
  type CheckInRange,
  checkInRangeSchema,
  checkInSchema,
  type MoveCheckIn,
  moveCheckInSchema,
  type PastCalls,
  pastCallsSchema,
} from '../dto/check-in.dto.js';
import { CheckInsService } from '../services/check-ins.service.js';

const ACCESS = [COMMON_ERRORS.UNAUTHENTICATED, COMMON_ERRORS.FORBIDDEN];
const SLOT = [
  CHECKIN_ERRORS.OUTSIDE_HOURS,
  CHECKIN_ERRORS.OVERLAP,
  CHECKIN_ERRORS.IN_PAST,
];
const idPipe = new ZodValidationPipe(
  checkInIdParamsSchema,
  CHECKIN_ERRORS.NOT_FOUND,
);

@ApiTags('check-ins')
@ApiBearerAuth()
@Roles('researcher')
@Controller('researcher')
export class CheckInsController {
  constructor(private readonly checkIns: CheckInsService) {}

  @Get('check-ins')
  @ApiOperation({
    operationId: 'listResearcherCheckIns',
    summary:
      'The researcher’s booked check-ins, from a day ago to two weeks ahead unless a range is given',
  })
  @ApiQuery({ name: 'from', required: false })
  @ApiQuery({ name: 'to', required: false })
  @ApiZodResponse(
    200,
    bookingResultSchema,
    'Check-ins in the range, soonest first',
  )
  @ApiErrors(COMMON_ERRORS.VALIDATION_FAILED, ...ACCESS)
  list(
    @CurrentUser() user: AuthUser,
    @Query(new ZodValidationPipe(checkInRangeSchema)) range: CheckInRange,
  ): Promise<BookingResult> {
    return this.checkIns.list(user.id, range);
  }

  @Post('check-ins')
  @ApiOperation({
    operationId: 'bookCheckIn',
    summary:
      'Book a check-in with one of your students, once or every week until their 8 weeks end',
  })
  @ApiZodBody(bookCheckInSchema)
  @ApiZodResponse(201, bookingResultSchema, 'Every booking made')
  @ApiErrors(
    COMMON_ERRORS.VALIDATION_FAILED,
    COMMON_ERRORS.NOT_FOUND,
    ...SLOT,
    ...ACCESS,
  )
  book(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(bookCheckInSchema)) body: BookCheckIn,
  ): Promise<BookingResult> {
    return this.checkIns.book(user.id, body);
  }

  @Patch('check-ins/:id')
  @ApiOperation({
    operationId: 'moveCheckIn',
    summary: 'Move one check-in or change its note',
  })
  @ApiZodBody(moveCheckInSchema)
  @ApiZodResponse(200, checkInSchema, 'The booking')
  @ApiErrors(
    COMMON_ERRORS.VALIDATION_FAILED,
    CHECKIN_ERRORS.NOT_FOUND,
    ...SLOT,
    ...ACCESS,
  )
  move(
    @CurrentUser() user: AuthUser,
    @Param(idPipe) { id }: { id: string },
    @Body(new ZodValidationPipe(moveCheckInSchema)) body: MoveCheckIn,
  ): Promise<CheckInDto> {
    return this.checkIns.move(user.id, id, body);
  }

  @Delete('check-ins/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    operationId: 'cancelCheckIn',
    summary: 'Cancel one check-in that hasn’t started',
  })
  @ApiResponse({ status: 204, description: 'Cancelled' })
  @ApiErrors(CHECKIN_ERRORS.NOT_FOUND, CHECKIN_ERRORS.IN_PAST, ...ACCESS)
  cancel(
    @CurrentUser() user: AuthUser,
    @Param(idPipe) { id }: { id: string },
  ): Promise<void> {
    return this.checkIns.cancel(user.id, id);
  }

  @Post('check-ins/:id/note')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    operationId: 'noteCheckIn',
    summary:
      'Write up a call once it has started: attended, minutes, outcome and a note (encrypted)',
  })
  @ApiZodBody(callNoteSchema)
  @ApiResponse({ status: 204, description: 'Saved' })
  @ApiErrors(
    COMMON_ERRORS.VALIDATION_FAILED,
    CHECKIN_ERRORS.NOT_FOUND,
    CHECKIN_ERRORS.NOT_OPEN,
    ...ACCESS,
  )
  note(
    @CurrentUser() user: AuthUser,
    @Param(idPipe) { id }: { id: string },
    @Body(new ZodValidationPipe(callNoteSchema)) body: CallNoteBody,
  ): Promise<void> {
    return this.checkIns.note(user.id, id, body);
  }

  @Get('students/:id/calls')
  @ApiOperation({
    operationId: 'listStudentCalls',
    summary:
      'A student’s past calls with attendance, minutes, their feedback and your note',
  })
  @ApiZodResponse(200, pastCallsSchema, 'Past calls, newest first')
  @ApiErrors(COMMON_ERRORS.NOT_FOUND, ...ACCESS)
  pastCalls(
    @CurrentUser() user: AuthUser,
    @Param(
      new ZodValidationPipe(checkInIdParamsSchema, COMMON_ERRORS.NOT_FOUND),
    )
    { id }: { id: string },
  ): Promise<PastCalls> {
    return this.checkIns.pastCalls(user.id, id);
  }
}
