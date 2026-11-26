import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { TaskResultDecision } from '../schemas/task-result.schema';

export class TaskResultReviewDto {
  @ApiProperty({ enum: TaskResultDecision })
  @IsEnum(TaskResultDecision)
  decision!: TaskResultDecision;

  @ApiPropertyOptional({
    maxLength: 2000,
    description: 'Required when requesting changes',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reason?: string;
}
