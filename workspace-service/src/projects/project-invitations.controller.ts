import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ResponseMessage } from '../common/response-message.decorator';
import {
  AcceptInvitationDto,
  InviteMemberDto,
} from '../dtos/member-invitation.dto';
import { ProjectInvitationsService } from './project-invitations.service';

@ApiTags('Project Invitations')
@ApiBearerAuth()
@Controller('projects')
export class ProjectInvitationsController {
  constructor(private readonly invitations: ProjectInvitationsService) {}

  @Post('invitations/accept')
  @ResponseMessage('Chấp nhận lời mời tham gia dự án thành công')
  @ApiOperation({ summary: 'Xác nhận chấp nhận lời mời tham gia dự án qua token' })
  acceptInvitation(
    @Headers('authorization') authorization: string | undefined,
    @Body() dto: AcceptInvitationDto,
  ) {
    return this.invitations.acceptInvitation(authorization, dto);
  }

  @Post(':projectId/invitations')
  @ResponseMessage('Gửi lời mời tham gia dự án thành công')
  @ApiOperation({ summary: 'Gửi lời mời tham gia dự án qua email (chỉ Owner)' })
  createInvitation(
    @Param('projectId') projectId: string,
    @Headers('authorization') authorization: string | undefined,
    @Body() dto: InviteMemberDto,
  ) {
    return this.invitations.createInvitation(projectId, authorization, dto);
  }

  @Get(':projectId/invitations')
  @ResponseMessage('Lấy danh sách lời mời tham gia dự án thành công')
  @ApiOperation({
    summary: 'Xem danh sách lời mời của dự án và tự động cập nhật lời mời hết hạn',
  })
  listInvitations(
    @Param('projectId') projectId: string,
    @Headers('authorization') authorization: string | undefined,
  ) {
    return this.invitations.listInvitations(projectId, authorization);
  }

  @Post(':projectId/invitations/:invitationId/resend')
  @ResponseMessage('Gửi lại lời mời tham gia dự án thành công')
  @ApiOperation({ summary: 'Gửi lại và gia hạn lời mời tham gia dự án (chỉ Owner)' })
  resendInvitation(
    @Param('projectId') projectId: string,
    @Param('invitationId') invitationId: string,
    @Headers('authorization') authorization: string | undefined,
  ) {
    return this.invitations.resendInvitation(
      projectId,
      invitationId,
      authorization,
    );
  }

  @Delete(':projectId/invitations/:invitationId')
  @ResponseMessage('Thu hồi lời mời tham gia dự án thành công')
  @ApiOperation({ summary: 'Thu hồi lời mời tham gia dự án (chỉ Owner)' })
  revokeInvitation(
    @Param('projectId') projectId: string,
    @Param('invitationId') invitationId: string,
    @Headers('authorization') authorization: string | undefined,
  ) {
    return this.invitations.revokeInvitation(
      projectId,
      invitationId,
      authorization,
    );
  }
}

