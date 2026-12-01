import { Body, Controller, Get, Patch, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '../../../../shared/decorators/current-user.decorator.js';
import { Roles } from '../../../../shared/decorators/roles.decorator.js';
import { COMMON_ERRORS } from '../../../../shared/errors/error-codes.js';
import {
  ApiErrors,
  ApiZodBody,
  ApiZodResponse,
} from '../../../../shared/openapi/zod-openapi.js';
import { ZodValidationPipe } from '../../../../shared/pipes/zod-validation.pipe.js';
import type { AuthUser } from '../../../../shared/types/auth-user.js';
import { CaseloadService } from '../../caseload/services/caseload.service.js';
import {
  type Caseload,
  caseloadSchema,
} from '../../caseload/dto/caseload.dto.js';
import {
  type ResearcherSettingsDto,
  researcherSettingsSchema,
} from '../../settings/dto/researcher-settings.dto.js';
import { ResearcherSettingsService } from '../../settings/services/researcher-settings.service.js';
import {
  type ResearcherProfileDto,
  researcherProfileSchema,
  type UpdateResearcherProfile,
  updateResearcherProfileSchema,
} from '../dto/researcher-profile.dto.js';
import { ResearcherProfileService } from '../services/researcher-profile.service.js';

const ACCESS = [COMMON_ERRORS.UNAUTHENTICATED, COMMON_ERRORS.FORBIDDEN];

@ApiTags('researcher')
@ApiBearerAuth()
@Roles('researcher')
@Controller('researcher')
export class ResearcherController {
  constructor(
    private readonly profile: ResearcherProfileService,
    private readonly settings: ResearcherSettingsService,
    private readonly caseload: CaseloadService,
  ) {}

  @Get('profile')
  @ApiOperation({
    operationId: 'getResearcherProfile',
    summary: 'The researcher’s own profile',
  })
  @ApiZodResponse(200, researcherProfileSchema, 'The profile')
  @ApiErrors(COMMON_ERRORS.NOT_FOUND, ...ACCESS)
  getProfile(@CurrentUser() user: AuthUser): Promise<ResearcherProfileDto> {
    return this.profile.get(user.id);
  }

  @Patch('profile')
  @ApiOperation({
    operationId: 'updateResearcherProfile',
    summary: 'Change name, title, bio or whether they’re taking new students',
  })
  @ApiZodBody(updateResearcherProfileSchema)
  @ApiZodResponse(200, researcherProfileSchema, 'The updated profile')
  @ApiErrors(
    COMMON_ERRORS.VALIDATION_FAILED,
    COMMON_ERRORS.NOT_FOUND,
    ...ACCESS,
  )
  updateProfile(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(updateResearcherProfileSchema))
    body: UpdateResearcherProfile,
  ): Promise<ResearcherProfileDto> {
    return this.profile.update(user.id, body);
  }

  @Get('settings')
  @ApiOperation({
    operationId: 'getResearcherSettings',
    summary:
      'Working hours and notification switches; defaults until first saved',
  })
  @ApiZodResponse(200, researcherSettingsSchema, 'The settings')
  @ApiErrors(...ACCESS)
  getSettings(@CurrentUser() user: AuthUser): Promise<ResearcherSettingsDto> {
    return this.settings.get(user.id);
  }

  @Put('settings')
  @ApiOperation({
    operationId: 'saveResearcherSettings',
    summary: 'Replace working hours and notification switches',
  })
  @ApiZodBody(researcherSettingsSchema)
  @ApiZodResponse(200, researcherSettingsSchema, 'The saved settings')
  @ApiErrors(COMMON_ERRORS.VALIDATION_FAILED, ...ACCESS)
  saveSettings(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(researcherSettingsSchema))
    body: ResearcherSettingsDto,
  ): Promise<ResearcherSettingsDto> {
    return this.settings.save(user.id, body);
  }

  @Get('students')
  @ApiOperation({
    operationId: 'listCaseload',
    summary:
      'The researcher’s own students, with week, last activity, recent moods, alerts and sessions done',
  })
  @ApiZodResponse(200, caseloadSchema, 'The caseload')
  @ApiErrors(...ACCESS)
  listStudents(@CurrentUser() user: AuthUser): Promise<Caseload> {
    return this.caseload.list(user.id);
  }
}
