import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { TaskPriority } from './task.model';

export const Trim = () =>
  Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));
export const WhenProvided = () => ValidateIf((_object, value) => value !== undefined);

export class CreateTaskDto {
  @ApiProperty({ maxLength: 200 })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title!: string;

  @ApiPropertyOptional({ maxLength: 4000 })
  @WhenProvided()
  @IsString()
  @MaxLength(4000)
  description?: string;

  @ApiPropertyOptional({ enum: TaskPriority, default: TaskPriority.MEDIUM })
  @WhenProvided()
  @IsEnum(TaskPriority)
  priority?: TaskPriority;

  @ApiProperty({ example: '2026-11-30' })
  @IsString()
  startDate!: string;

  @ApiProperty({ example: '2026-12-05' })
  @IsString()
  dueDate!: string;
}

export class TaskVersionDto {
  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  version!: number;
}

export class DeleteTaskQueryDto extends TaskVersionDto {
  @Transform(({ value }) =>
    typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value,
  )
  declare version: number;
}

export class UpdateTaskDto extends TaskVersionDto {
  @ApiPropertyOptional({ maxLength: 200 })
  @WhenProvided()
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional({ maxLength: 4000 })
  @WhenProvided()
  @IsString()
  @MaxLength(4000)
  description?: string;

  @ApiPropertyOptional({ enum: TaskPriority })
  @WhenProvided()
  @IsEnum(TaskPriority)
  priority?: TaskPriority;

  @ApiPropertyOptional({ example: '2026-11-30' })
  @WhenProvided()
  @IsString()
  startDate?: string;
}

export class AssignTaskDto extends TaskVersionDto {
  @ApiProperty()
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  assigneeId!: string;

  @ApiPropertyOptional({ maxLength: 1000 })
  @WhenProvided()
  @Trim()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}

export class ReopenTaskDto extends TaskVersionDto {
  @ApiProperty({ maxLength: 1000 })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  reason!: string;
}

export class TaskPageDto {
  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @WhenProvided()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10_000_000)
  page?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @WhenProvided()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class TaskCalendarDto extends TaskPageDto {
  @ApiProperty({ example: '2026-11-30' })
  @IsString()
  from!: string;

  @ApiProperty({ example: '2026-12-31' })
  @IsString()
  to!: string;
}

const TASK_FILTER_STATUSES = ['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE'] as const;
type TaskFilterStatus = (typeof TASK_FILTER_STATUSES)[number];

const QueryList = () => Transform(({ value }) => {
  if (typeof value === 'string') return [value.trim()];
  if (Array.isArray(value)) {
    return value.map((entry) => typeof entry === 'string' ? entry.trim() : entry);
  }
  return value;
});

export class TaskFilterDto extends TaskPageDto {
  @ApiPropertyOptional({ description: 'Substring of the task code or title', maxLength: 200 })
  @WhenProvided()
  @Trim()
  @IsString()
  @MaxLength(200)
  q?: string;

  @ApiPropertyOptional({ type: [String], description: 'Repeat this query key for multiple assignees' })
  @WhenProvided()
  @QueryList()
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @MaxLength(128, { each: true })
  assigneeId?: string[];

  @ApiPropertyOptional({ type: [String], description: 'Repeat this query key for multiple labels' })
  @WhenProvided()
  @QueryList()
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @MaxLength(128, { each: true })
  labelId?: string[];

  @ApiPropertyOptional({ enum: [...TASK_FILTER_STATUSES], isArray: true, description: 'Repeat this query key for multiple statuses' })
  @WhenProvided()
  @QueryList()
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  @IsIn(TASK_FILTER_STATUSES, { each: true })
  status?: TaskFilterStatus[];

  @ApiPropertyOptional({ format: 'date', example: '2026-12-01' })
  @WhenProvided()
  @IsString()
  dueFrom?: string;

  @ApiPropertyOptional({ format: 'date', example: '2026-12-31' })
  @WhenProvided()
  @IsString()
  dueTo?: string;
}
