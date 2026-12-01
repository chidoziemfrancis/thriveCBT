import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';

import { CurrentUser } from '../../../shared/decorators/current-user.decorator.js';
import { Roles } from '../../../shared/decorators/roles.decorator.js';
import { ALERT_ERRORS } from '../../../shared/errors/codes/alerts.errors.js';
import { COMMON_ERRORS } from '../../../shared/errors/error-codes.js';
import {
  ApiErrors,
  ApiZodBody,
  ApiZodResponse,
} from '../../../shared/openapi/zod-openapi.js';
import { ZodValidationPipe } from '../../../shared/pipes/zod-validation.pipe.js';
import type { AuthUser } from '../../../shared/types/auth-user.js';
import {
  type AddAlertEvent,
  addAlertEventSchema,
  type AlertDetail,
  alertDetailSchema,
  type AlertEventDto,
  alertEventSchema,
  alertIdParamsSchema,
  type AlertList,
  type AlertListQuery,
  alertListQuerySchema,
  alertListSchema,
} from '../dto/researcher-alerts.dto.js';
import { ResearcherAlertsService } from '../services/researcher-alerts.service.js';

const ACCESS = [COMMON_ERRORS.UNAUTHENTICATED, COMMON_ERRORS.FORBIDDEN];
const idPipe = new ZodValidationPipe(
  alertIdParamsSchema,
  ALERT_ERRORS.NOT_FOUND,
);

@ApiTags('researcher')
@ApiBearerAuth()
@Roles('researcher')
@Controller('researcher/alerts')
export class ResearcherAlertsController {
  constructor(private readonly alerts: ResearcherAlertsService) {}

  @Get()
  @ApiOperation({
    operationId: 'listResearcherAlerts',
    summary:
      'The researcher’s own alerts, newest first: open (default), handled or all',
  })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ['open', 'handled', 'all'],
  })
  @ApiZodResponse(200, alertListSchema, 'The alerts')
  @ApiErrors(COMMON_ERRORS.VALIDATION_FAILED, ...ACCESS)
  list(
    @CurrentUser() user: AuthUser,
    @Query(new ZodValidationPipe(alertListQuerySchema)) query: AlertListQuery,
  ): Promise<AlertList> {
    return this.alerts.list(user.id, query);
  }

  @Get(':id')
  @ApiOperation({
    operationId: 'getResearcherAlert',
    summary: 'One alert and what was done about it',
  })
  @ApiZodResponse(200, alertDetailSchema, 'The alert and its events')
  @ApiErrors(ALERT_ERRORS.NOT_FOUND, ...ACCESS)
  get(
    @CurrentUser() user: AuthUser,
    @Param(idPipe) { id }: { id: string },
  ): Promise<AlertDetail> {
    return this.alerts.get(user.id, id);
  }

  @Post(':id/events')
  @ApiOperation({
    operationId: 'addResearcherAlertEvent',
    summary:
      'Record what was done: acknowledged, a note, contact viewed, escalated (tells the study lead) or handled',
  })
  @ApiZodBody(addAlertEventSchema)
  @ApiZodResponse(201, alertEventSchema, 'The saved event')
  @ApiErrors(
    COMMON_ERRORS.VALIDATION_FAILED,
    ALERT_ERRORS.NOT_FOUND,
    ALERT_ERRORS.ALREADY_HANDLED,
    ...ACCESS,
  )
  addEvent(
    @CurrentUser() user: AuthUser,
    @Param(idPipe) { id }: { id: string },
    @Body(new ZodValidationPipe(addAlertEventSchema)) body: AddAlertEvent,
  ): Promise<AlertEventDto> {
    return this.alerts.addEvent(user.id, id, body);
  }
}
