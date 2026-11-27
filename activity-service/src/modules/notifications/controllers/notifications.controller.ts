import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiGoneResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { AuthenticatedUser } from '../../../common/access/project-access.types';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { AuthenticatedUserGuard } from '../../../common/guards/authenticated-user.guard';
import {
  NotificationQueryDto,
  NotificationScopeDto,
} from '../dtos/notification-query.dto';
import { NotificationInboxService } from '../services/notification-inbox.service';
import { NotificationOpenService } from '../services/notification-open.service';

@ApiTags('Notifications')
@ApiBearerAuth()
@UseGuards(AuthenticatedUserGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(
    private readonly inbox: NotificationInboxService,
    private readonly opener: NotificationOpenService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List my notifications, newest first' })
  findMany(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: NotificationQueryDto,
  ) {
    return this.inbox.findMany(user.userId, query);
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Count my unread notifications' })
  countUnread(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: NotificationScopeDto,
  ) {
    return this.inbox.countUnread(user.userId, query);
  }

  @Patch('read-all')
  @ApiOperation({ summary: 'Mark all (or one project) notifications as read' })
  markAllRead(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: NotificationScopeDto,
  ) {
    return this.inbox.markAllRead(user.userId, query);
  }

  @Patch(':notificationId/read')
  @ApiOperation({ summary: 'Mark one notification as read' })
  markRead(
    @CurrentUser() user: AuthenticatedUser,
    @Param('notificationId') notificationId: string,
  ) {
    return this.inbox.markRead(notificationId, user.userId);
  }

  @Post(':notificationId/open')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Open the target object after re-checking project membership and existence',
  })
  @ApiGoneResponse({ description: 'The referenced object was deleted' })
  open(
    @CurrentUser() user: AuthenticatedUser,
    @Param('notificationId') notificationId: string,
  ) {
    return this.opener.open(notificationId, user);
  }
}
