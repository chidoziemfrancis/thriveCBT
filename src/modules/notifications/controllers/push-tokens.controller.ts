import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  Put,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

import { CurrentUser } from '../../../shared/decorators/current-user.decorator.js';
import { Roles } from '../../../shared/decorators/roles.decorator.js';
import { COMMON_ERRORS } from '../../../shared/errors/error-codes.js';
import { ApiErrors, ApiZodBody } from '../../../shared/openapi/zod-openapi.js';
import { ZodValidationPipe } from '../../../shared/pipes/zod-validation.pipe.js';
import type { AuthUser } from '../../../shared/types/auth-user.js';
import {
  pushTokenParamsSchema,
  type RegisterPushToken,
  registerPushTokenSchema,
} from '../dto/push-token.dto.js';
import { PushTokensService } from '../services/push-tokens.service.js';

const ACCESS = [COMMON_ERRORS.UNAUTHENTICATED, COMMON_ERRORS.FORBIDDEN];

@ApiTags('notifications')
@ApiBearerAuth()
@Roles('student', 'researcher')
@Controller('me/push-tokens')
export class PushTokensController {
  constructor(private readonly tokens: PushTokensService) {}

  @Put()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    operationId: 'registerPushToken',
    summary:
      'Register this phone for push notifications; sent each time the app opens',
  })
  @ApiZodBody(registerPushTokenSchema)
  @ApiResponse({ status: 204, description: 'Registered' })
  @ApiErrors(COMMON_ERRORS.VALIDATION_FAILED, ...ACCESS)
  register(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(registerPushTokenSchema))
    body: RegisterPushToken,
  ): Promise<void> {
    return this.tokens.register(user, body);
  }

  @Delete(':token')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    operationId: 'removePushToken',
    summary: 'Stop pushes to this phone; called before signing out',
  })
  @ApiParam({ name: 'token', description: 'The Expo push token, URL-encoded' })
  @ApiResponse({ status: 204, description: 'Removed, or was never registered' })
  @ApiErrors(COMMON_ERRORS.VALIDATION_FAILED, ...ACCESS)
  remove(
    @CurrentUser() user: AuthUser,
    @Param(new ZodValidationPipe(pushTokenParamsSchema))
    { token }: { token: string },
  ): Promise<void> {
    return this.tokens.remove(user.id, token);
  }
}
