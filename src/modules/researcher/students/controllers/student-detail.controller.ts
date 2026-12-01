import { Controller, Get, Param, Req } from '@nestjs/common';
import type { Request } from 'express';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { z } from 'zod';

import { CurrentUser } from '../../../../shared/decorators/current-user.decorator.js';
import { Roles } from '../../../../shared/decorators/roles.decorator.js';
import { COMMON_ERRORS } from '../../../../shared/errors/error-codes.js';
import {
  ApiErrors,
  ApiZodResponse,
} from '../../../../shared/openapi/zod-openapi.js';
import { ZodValidationPipe } from '../../../../shared/pipes/zod-validation.pipe.js';
import type { AuthUser } from '../../../../shared/types/auth-user.js';
import {
  studentActivitiesSchema,
  type StudentCoping,
  studentCopingSchema,
  studentEmergencyContactSchema,
  type StudentEmergencyContact,
  type StudentEpqr,
  studentEpqrSchema,
  studentIdParamsSchema,
  studentMoodsSchema,
  type StudentPhq9,
  studentPhq9Schema,
  studentPositiveEntriesSchema,
  studentSessionsSchema,
  type StudentSummary,
  studentSummarySchema,
  studentThoughtRecordsSchema,
  type StudentWellPlan,
  studentWellPlanSchema,
} from '../dto/student-detail.dto.js';
import { StudentDetailService } from '../services/student-detail.service.js';

// A student who isn't the researcher's own answers 404, the same as one who doesn't exist.
const ERRORS = [
  COMMON_ERRORS.VALIDATION_FAILED,
  COMMON_ERRORS.NOT_FOUND,
  COMMON_ERRORS.UNAUTHENTICATED,
  COMMON_ERRORS.FORBIDDEN,
];
const idPipe = new ZodValidationPipe(
  studentIdParamsSchema,
  COMMON_ERRORS.NOT_FOUND,
);

@ApiTags('researcher')
@ApiBearerAuth()
@Roles('researcher')
@Controller('researcher/students')
export class StudentDetailController {
  constructor(private readonly students: StudentDetailService) {}

  @Get(':id')
  @ApiOperation({
    operationId: 'getStudentSummary',
    summary:
      'A student’s summary: week, last activity, sessions done and PHQ-9 start and end',
  })
  @ApiZodResponse(200, studentSummarySchema, 'Read-only')
  @ApiErrors(...ERRORS)
  summary(
    @CurrentUser() user: AuthUser,
    @Param(idPipe) { id }: { id: string },
  ): Promise<StudentSummary> {
    return this.students.summary(user.id, id);
  }

  @Get(':id/phq9')
  @ApiOperation({
    operationId: 'getStudentPhq9',
    summary: 'Both PHQ-9s with every answer',
  })
  @ApiZodResponse(200, studentPhq9Schema, 'Read-only')
  @ApiErrors(...ERRORS)
  phq9(
    @CurrentUser() user: AuthUser,
    @Param(idPipe) { id }: { id: string },
  ): Promise<StudentPhq9> {
    return this.students.phq9(user.id, id);
  }

  @Get(':id/epqr')
  @ApiOperation({
    operationId: 'getStudentEpqr',
    summary:
      'All 100 EPQ-R answers and the four scale scores; 404 if not taken',
  })
  @ApiZodResponse(200, studentEpqrSchema, 'Read-only')
  @ApiErrors(...ERRORS)
  epqr(
    @CurrentUser() user: AuthUser,
    @Param(idPipe) { id }: { id: string },
  ): Promise<StudentEpqr> {
    return this.students.epqr(user.id, id);
  }

  @Get(':id/moods')
  @ApiOperation({ operationId: 'getStudentMoods', summary: 'Mood entries' })
  @ApiZodResponse(200, studentMoodsSchema, 'Read-only')
  @ApiErrors(...ERRORS)
  moods(
    @CurrentUser() user: AuthUser,
    @Param(idPipe) { id }: { id: string },
  ): Promise<z.infer<typeof studentMoodsSchema>> {
    return this.students.moods(user.id, id);
  }

  @Get(':id/sessions')
  @ApiOperation({
    operationId: 'getStudentSessions',
    summary: 'Progress and answers for each session',
  })
  @ApiZodResponse(200, studentSessionsSchema, 'Read-only')
  @ApiErrors(...ERRORS)
  sessions(
    @CurrentUser() user: AuthUser,
    @Param(idPipe) { id }: { id: string },
  ): Promise<z.infer<typeof studentSessionsSchema>> {
    return this.students.sessions(user.id, id);
  }

  @Get(':id/thought-records')
  @ApiOperation({
    operationId: 'getStudentThoughtRecords',
    summary: 'Thought records',
  })
  @ApiZodResponse(200, studentThoughtRecordsSchema, 'Read-only')
  @ApiErrors(...ERRORS)
  thoughtRecords(
    @CurrentUser() user: AuthUser,
    @Param(idPipe) { id }: { id: string },
  ): Promise<z.infer<typeof studentThoughtRecordsSchema>> {
    return this.students.thoughtRecords(user.id, id);
  }

  @Get(':id/activities')
  @ApiOperation({
    operationId: 'getStudentActivities',
    summary: 'Planned activities and how they went',
  })
  @ApiZodResponse(200, studentActivitiesSchema, 'Read-only')
  @ApiErrors(...ERRORS)
  activities(
    @CurrentUser() user: AuthUser,
    @Param(idPipe) { id }: { id: string },
  ): Promise<z.infer<typeof studentActivitiesSchema>> {
    return this.students.activities(user.id, id);
  }

  @Get(':id/coping')
  @ApiOperation({
    operationId: 'getStudentCoping',
    summary:
      'Toolkit, tool uses, stress log and how much of the crisis plan is filled in',
  })
  @ApiZodResponse(200, studentCopingSchema, 'Read-only')
  @ApiErrors(...ERRORS)
  coping(
    @CurrentUser() user: AuthUser,
    @Param(idPipe) { id }: { id: string },
  ): Promise<StudentCoping> {
    return this.students.coping(user.id, id);
  }

  @Get(':id/positive-entries')
  @ApiOperation({
    operationId: 'getStudentPositiveEntries',
    summary: 'The positive log',
  })
  @ApiZodResponse(200, studentPositiveEntriesSchema, 'Read-only')
  @ApiErrors(...ERRORS)
  positiveEntries(
    @CurrentUser() user: AuthUser,
    @Param(idPipe) { id }: { id: string },
  ): Promise<z.infer<typeof studentPositiveEntriesSchema>> {
    return this.students.positiveEntries(user.id, id);
  }

  @Get(':id/well-plan')
  @ApiOperation({
    operationId: 'getStudentWellPlan',
    summary: 'The staying-well plan, or null',
  })
  @ApiZodResponse(200, studentWellPlanSchema, 'Read-only')
  @ApiErrors(...ERRORS)
  wellPlan(
    @CurrentUser() user: AuthUser,
    @Param(idPipe) { id }: { id: string },
  ): Promise<StudentWellPlan> {
    return this.students.wellPlan(user.id, id);
  }
  @Get(':id/emergency-contact')
  @ApiOperation({
    operationId: 'getStudentEmergencyContact',
    summary:
      'The student’s emergency contact, for when you’re seriously worried; every look is written to the audit log',
  })
  @ApiZodResponse(200, studentEmergencyContactSchema, 'The contact')
  @ApiErrors(...ERRORS)
  emergencyContact(
    @CurrentUser() user: AuthUser,
    @Param(idPipe) { id }: { id: string },
    @Req() request: Request,
  ): Promise<StudentEmergencyContact> {
    return this.students.emergencyContact(
      user.id,
      id,
      request.id ? String(request.id) : undefined,
    );
  }
}
