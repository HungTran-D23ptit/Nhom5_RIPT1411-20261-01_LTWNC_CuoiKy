import { IsString, IsNotEmpty, IsOptional, IsBoolean, IsArray } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateRoleDto {
    @ApiProperty({ example: 'Quản lý dự án' })
    @IsString()
    @IsNotEmpty()
    name!: string;

    @ApiPropertyOptional({ example: 'project-manager' })
    @IsString()
    @IsOptional()
    code?: string;

    @ApiPropertyOptional({ example: 'Quản lý toàn diện các dự án và bảng công việc' })
    @IsString()
    @IsOptional()
    description?: string;

    @ApiPropertyOptional({ example: true, default: true })
    @IsBoolean()
    @IsOptional()
    can_edit?: boolean;

    @ApiPropertyOptional({ example: true, default: true })
    @IsBoolean()
    @IsOptional()
    can_delete?: boolean;

    @ApiPropertyOptional({ example: ['66dfb3...'] })
    @IsArray()
    @IsOptional()
    permission_ids?: string[];
}

export class UpdateRoleDto {
    @ApiPropertyOptional({ example: 'Quản lý dự án' })
    @IsString()
    @IsOptional()
    name?: string;

    @ApiPropertyOptional({ example: 'project-manager' })
    @IsString()
    @IsOptional()
    code?: string;

    @ApiPropertyOptional({ example: 'Quản lý toàn diện các dự án và bảng công việc' })
    @IsString()
    @IsOptional()
    description?: string;

    @ApiPropertyOptional({ example: true })
    @IsBoolean()
    @IsOptional()
    can_edit?: boolean;

    @ApiPropertyOptional({ example: true })
    @IsBoolean()
    @IsOptional()
    can_delete?: boolean;

    @ApiPropertyOptional({ example: ['66dfb3...'] })
    @IsArray()
    @IsOptional()
    permission_ids?: string[];
}

export class RoleQueryDto {
    @ApiPropertyOptional({ default: 1 })
    @Type(() => Number)
    @IsOptional()
    page?: number = 1;

    @ApiPropertyOptional({ default: 20 })
    @Type(() => Number)
    @IsOptional()
    limit?: number = 20;

    @ApiPropertyOptional({ example: 'admin' })
    @IsString()
    @IsOptional()
    keyword?: string;
}

