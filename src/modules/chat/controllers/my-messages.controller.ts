import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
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

import { CurrentUser } from '../../../shared/decorators/current-user.decorator.js';
import { Roles } from '../../../shared/decorators/roles.decorator.js';
import { StudyData } from '../../../shared/decorators/study-data.decorator.js';
import { CHAT_ERRORS } from '../../../shared/errors/codes/chat.errors.js';
import { STUDY_ERRORS } from '../../../shared/errors/codes/study.errors.js';
import { COMMON_ERRORS } from '../../../shared/errors/error-codes.js';
import {
  ApiErrors,
  ApiZodBody,
  ApiZodResponse,
} from '../../../shared/openapi/zod-openapi.js';
import { ZodValidationPipe } from '../../../shared/pipes/zod-validation.pipe.js';
import type { AuthUser } from '../../../shared/types/auth-user.js';
import {
  type MessageDto,
  type MessagePage,
  type MessagePageQuery,
  messagePageQuerySchema,
  messagePageSchema,
  messageSchema,
  type ReadUpTo,
  readUpToSchema,
  type SendMessage,
  sendMessageSchema,
} from '../dto/message.dto.js';
import { MyMessagesService } from '../services/my-messages.service.js';

const ACCESS = [
  STUDY_ERRORS.CONSENT_REQUIRED,
  STUDY_ERRORS.WITHDRAWN,
  COMMON_ERRORS.UNAUTHENTICATED,
  COMMON_ERRORS.FORBIDDEN,
];

@ApiTags('chat')
@ApiBearerAuth()
@Roles('student')
@StudyData()
@Controller('me/messages')
export class MyMessagesController {
  constructor(private readonly messages: MyMessagesService) {}

  @Get()
  @ApiOperation({
    operationId: 'listMyMessages',
    summary:
      'The student’s chat with their researcher, 50 at a time, newest page first',
  })
  @ApiQuery({ name: 'before', required: false })
  @ApiZodResponse(200, messagePageSchema, 'Messages, oldest first')
  @ApiErrors(
    COMMON_ERRORS.VALIDATION_FAILED,
    CHAT_ERRORS.MESSAGE_NOT_FOUND,
    ...ACCESS,
  )
  list(
    @CurrentUser() user: AuthUser,
    @Query(new ZodValidationPipe(messagePageQuerySchema))
    query: MessagePageQuery,
  ): Promise<MessagePage> {
    return this.messages.page(user.id, query);
  }

  @Post()
  @ApiOperation({
    operationId: 'sendMyMessage',
    summary:
      'Send a message to the researcher; risk words flag it and alert them, never block it',
  })
  @ApiZodBody(sendMessageSchema)
  @ApiZodResponse(201, messageSchema, 'The saved message')
  @ApiErrors(
    COMMON_ERRORS.VALIDATION_FAILED,
    CHAT_ERRORS.MESSAGE_TOO_LONG,
    CHAT_ERRORS.MESSAGE_ID_TAKEN,
    CHAT_ERRORS.NO_RESEARCHER,
    ...ACCESS,
  )
  send(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(sendMessageSchema)) body: SendMessage,
  ): Promise<MessageDto> {
    return this.messages.send(user.id, body);
  }

  @Post('read')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    operationId: 'readMyMessages',
    summary: 'Mark the researcher’s messages read, up to and including one',
  })
  @ApiZodBody(readUpToSchema)
  @ApiResponse({ status: 204, description: 'Marked read' })
  @ApiErrors(
    COMMON_ERRORS.VALIDATION_FAILED,
    CHAT_ERRORS.MESSAGE_NOT_FOUND,
    CHAT_ERRORS.NO_RESEARCHER,
    ...ACCESS,
  )
  read(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(readUpToSchema)) body: ReadUpTo,
  ): Promise<void> {
    return this.messages.markRead(user.id, body);
  }
}
