import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
    IsArray,
    IsEmail,
    IsEnum,
    IsNotEmpty,
    IsOptional,
    IsString,
    MinLength,
} from 'class-validator';
import { Role } from 'src/common/types/user.types';

const RoleValues = ['USER', 'ADMIN'] as const;

export class UserAdminCreateDto {
    @ApiProperty({ example: 'user@ptit.edu.vn' })
    @IsEmail({}, { message: 'Email không hợp lệ' })
    @IsNotEmpty({ message: 'Email không được để trống' })
    email!: string;

    @ApiProperty({ example: 'Password123@' })
    @IsString()
    @MinLength(6, { message: 'Mật khẩu phải có ít nhất 6 ký tự' })
    password!: string;

    @ApiPropertyOptional({ example: 'Nguyễn Văn A' })
    @IsOptional()
    @IsString()
    name?: string;

    @ApiPropertyOptional({ example: 'Nguyễn' })
    @IsOptional()
    @IsString()
    firstName?: string;

    @ApiPropertyOptional({ example: 'Văn A' })
    @IsOptional()
    @IsString()
    lastName?: string;

    @ApiPropertyOptional({ example: '0912345678' })
    @IsOptional()
    @IsString()
    phoneNumber?: string;

    @ApiPropertyOptional({ enum: RoleValues, default: 'USER' })
    @IsOptional()
    @IsEnum(RoleValues)
    role?: Role;

    @ApiPropertyOptional({ type: [String], example: [] })
    @IsOptional()
    @IsArray()
    @IsString({ each: true })
    role_ids?: string[];
}

export class UserAdminUpdateDto {
    @ApiPropertyOptional({ example: 'user@ptit.edu.vn' })
    @IsOptional()
    @IsEmail({}, { message: 'Email không hợp lệ' })
    email?: string;

    @ApiPropertyOptional({ example: 'Password123@' })
    @IsOptional()
    @IsString()
    @MinLength(6, { message: 'Mật khẩu phải có ít nhất 6 ký tự' })
    password?: string;

    @ApiPropertyOptional({ example: 'Nguyễn Văn A' })
    @IsOptional()
    @IsString()
    name?: string;

    @ApiPropertyOptional({ example: 'Nguyễn' })
    @IsOptional()
    @IsString()
    firstName?: string;

    @ApiPropertyOptional({ example: 'Văn A' })
    @IsOptional()
    @IsString()
    lastName?: string;

    @ApiPropertyOptional({ example: '0912345678' })
    @IsOptional()
    @IsString()
    phoneNumber?: string;

    @ApiPropertyOptional({ enum: RoleValues })
    @IsOptional()
    @IsEnum(RoleValues)
    role?: Role;

    @ApiPropertyOptional({ type: [String], example: [] })
    @IsOptional()
    @IsArray()
    @IsString({ each: true })
    role_ids?: string[];
}

