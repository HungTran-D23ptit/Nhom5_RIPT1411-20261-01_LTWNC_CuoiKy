import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsString, MaxLength, Min } from 'class-validator';

/** Body cho chốt (mục 65) và công bố (mục 67): revision hiện tại để chống ghi đè đồng thời. */
export class ReportRevisionDto {
  @ApiProperty({ minimum: 1, example: 3, description: 'Expected current report revision for optimistic concurrency' })
  @IsInt()
  @Min(1)
  revision!: number;
}

/** Body cho nhận xét theo thành viên (mục 64). Nội dung rỗng = xóa nhận xét của thành viên đó. */
export class MemberCommentDto extends ReportRevisionDto {
  @ApiProperty({ maxLength: 4000, example: 'Hoàn thành tốt phần API, cần chủ động báo tiến độ sớm hơn.' })
  @IsString()
  @MaxLength(4000)
  content!: string;
}

export class ReportStatusTransitionResultDto {
  @ApiProperty({ example: '6748e1a2b3c4d5e6f7a8b9c0' })
  id!: string;

  @ApiProperty({ enum: ['DRAFT', 'FINALIZED', 'PUBLISHED'], example: 'FINALIZED' })
  status!: string;

  @ApiProperty({ example: 4 })
  revision!: number;

  @ApiProperty({ required: false, nullable: true, example: '2026-11-30T08:00:00.000Z' })
  finalizedAt?: string | null;

  @ApiProperty({ required: false, nullable: true, example: null })
  publishedAt?: string | null;
}

export class MemberCommentItemDto {
  @ApiProperty({ example: 'user-1' })
  memberId!: string;

  @ApiProperty({ example: 'Hoàn thành tốt phần API.' })
  content!: string;

  @ApiProperty({ example: 'owner-1' })
  updatedBy!: string;

  @ApiProperty({ example: '2026-11-30T08:00:00.000Z' })
  updatedAt!: string;
}

export class MemberCommentResultDto {
  @ApiProperty({ example: '6748e1a2b3c4d5e6f7a8b9c0' })
  id!: string;

  @ApiProperty({ example: 3 })
  revision!: number;

  @ApiProperty({ type: [MemberCommentItemDto] })
  memberComments!: MemberCommentItemDto[];
}
