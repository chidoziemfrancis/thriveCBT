import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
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
import { CHAT_ERRORS } from '../../../shared/errors/codes/chat.errors.js';
import { COMMON_ERRORS } from '../../../shared/errors/error-codes.js';
import {
  ApiErrors,
  ApiZodBody,
  ApiZodResponse,
} from '../../../shared/openapi/zod-openapi.js';
import { ZodValidationPipe } from '../../../shared/pipes/zod-validation.pipe.js';
import type { AuthUser } from '../../../shared/types/auth-user.js';
import {
  type Conversations,
  conversationsSchema,
  type FollowUpBody,
  followUpSchema,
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
  studentIdParamsSchema,
} from '../dto/message.dto.js';
import { ConversationsService } from '../services/conversations.service.js';

const ACCESS = [COMMON_ERRORS.UNAUTHENTICATED, COMMON_ERRORS.FORBIDDEN];
const studentPipe = new ZodValidationPipe(
  studentIdParamsSchema,
  COMMON_ERRORS.NOT_FOUND,
);

@ApiTags('chat')
@ApiBearerAuth()
@Roles('researcher')
@Controller('researcher/conversations')
export class ConversationsController {
  constructor(private readonly conversations: ConversationsService) {}

  @Get()
  @ApiOperation({
    operationId: 'listConversations',
    summary:
      'One conversation per student: flagged first, then unread, then newest',
  })
  @ApiZodResponse(200, conversationsSchema, 'The researcher’s conversations')
  @ApiErrors(...ACCESS)
  list(@CurrentUser() user: AuthUser): Promise<Conversations> {
    return this.conversations.list(user.id);
  }

  @Get(':studentId/messages')
  @ApiOperation({
    operationId: 'listConversationMessages',
    summary: 'Messages with one student, 50 at a time, newest page first',
  })
  @ApiQuery({ name: 'before', required: false })
  @ApiZodResponse(200, messagePageSchema, 'Messages, oldest first')
  @ApiErrors(
    COMMON_ERRORS.VALIDATION_FAILED,
    COMMON_ERRORS.NOT_FOUND,
    CHAT_ERRORS.MESSAGE_NOT_FOUND,
    ...ACCESS,
  )
  messages(
    @CurrentUser() user: AuthUser,
    @Param(studentPipe) { studentId }: { studentId: string },
    @Query(new ZodValidationPipe(messagePageQuerySchema))
    query: MessagePageQuery,
  ): Promise<MessagePage> {
    return this.conversations.page(user.id, studentId, query);
  }

  @Post(':studentId/messages')
  @ApiOperation({
    operationId: 'sendConversationMessage',
    summary: 'Send a message to one of your students',
  })
  @ApiZodBody(sendMessageSchema)
  @ApiZodResponse(201, messageSchema, 'The saved message')
  @ApiErrors(
    COMMON_ERRORS.VALIDATION_FAILED,
    COMMON_ERRORS.NOT_FOUND,
    CHAT_ERRORS.MESSAGE_TOO_LONG,
    CHAT_ERRORS.MESSAGE_ID_TAKEN,
    ...ACCESS,
  )
  send(
    @CurrentUser() user: AuthUser,
    @Param(studentPipe) { studentId }: { studentId: string },
    @Body(new ZodValidationPipe(sendMessageSchema)) body: SendMessage,
  ): Promise<MessageDto> {
    return this.conversations.send(user.id, studentId, body);
  }

  @Post(':studentId/read')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    operationId: 'readConversation',
    summary: 'Mark the student’s messages read, up to and including one',
  })
  @ApiZodBody(readUpToSchema)
  @ApiResponse({ status: 204, description: 'Marked read' })
  @ApiErrors(
    COMMON_ERRORS.VALIDATION_FAILED,
    COMMON_ERRORS.NOT_FOUND,
    CHAT_ERRORS.MESSAGE_NOT_FOUND,
    ...ACCESS,
  )
  read(
    @CurrentUser() user: AuthUser,
    @Param(studentPipe) { studentId }: { studentId: string },
    @Body(new ZodValidationPipe(readUpToSchema)) body: ReadUpTo,
  ): Promise<void> {
    return this.conversations.markRead(user.id, studentId, body);
  }

  @Put(':studentId/follow-up')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    operationId: 'setConversationFollowUp',
    summary: 'Mark or unmark a conversation to come back to; only you see it',
  })
  @ApiZodBody(followUpSchema)
  @ApiResponse({ status: 204, description: 'Saved' })
  @ApiErrors(
    COMMON_ERRORS.VALIDATION_FAILED,
    COMMON_ERRORS.NOT_FOUND,
    ...ACCESS,
  )
  followUp(
    @CurrentUser() user: AuthUser,
    @Param(studentPipe) { studentId }: { studentId: string },
    @Body(new ZodValidationPipe(followUpSchema)) body: FollowUpBody,
  ): Promise<void> {
    return this.conversations.setFollowUp(user.id, studentId, body.followUp);
  }
}
