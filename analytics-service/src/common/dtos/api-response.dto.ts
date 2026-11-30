import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export abstract class ApiBaseResponseDto {
  @ApiProperty({ description: 'HTTP status code', example: 200 })
  statusCode!: number;

  @ApiProperty({
    description: 'ISO-8601 response timestamp',
    example: '2026-11-29T00:00:00.000Z',
  })
  timestamp!: string;

  @ApiProperty({ description: 'Response message', example: 'OK' })
  message!: string;
}

export class ApiErrorResponseDto {
  @ApiProperty({ example: 400 })
  statusCode!: number;

  @ApiProperty({ example: 'Validation failed' })
  message!: string;

  @ApiProperty({ example: '2026-11-29T00:00:00.000Z' })
  timestamp!: string;

  @ApiProperty({ example: '/analytics/projects/demo-analytics/reports' })
  path!: string;

  @ApiProperty({ example: 'POST' })
  method!: string;
}

export function SwaggerResponse<TModel>(model: new () => TModel) {
  class WrappedResponseDto extends ApiBaseResponseDto {
    @ApiProperty({ type: () => model, description: 'Response payload' })
    @Type(() => model)
    data!: TModel;
  }

  Object.defineProperty(WrappedResponseDto, 'name', {
    value: `${model.name}Envelope`,
  });

  return WrappedResponseDto;
}

export function SwaggerArrayResponse<TModel>(model: new () => TModel) {
  class WrappedArrayResponseDto extends ApiBaseResponseDto {
    @ApiProperty({ type: () => model, isArray: true, description: 'Response array payload' })
    @Type(() => model)
    data!: TModel[];
  }

  Object.defineProperty(WrappedArrayResponseDto, 'name', {
    value: `${model.name}ArrayEnvelope`,
  });

  return WrappedArrayResponseDto;
}
