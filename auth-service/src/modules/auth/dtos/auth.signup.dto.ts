import { faker } from '@faker-js/faker';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsOptional, IsString, MinLength } from 'class-validator';

export class AuthSignupDto {
    @ApiProperty({
        description: 'User email address',
        example: faker.internet.email(),
        format: 'email',
    })
    @IsEmail()
    @IsNotEmpty()
    email!: string;

    @ApiProperty({
        description: 'User password (minimum 6 characters)',
        example: faker.internet.password({ length: 12 }),
        minLength: 6,
    })
    @IsString()
    @IsNotEmpty()
    @MinLength(6)
    password!: string;

    @ApiPropertyOptional({
        description: 'User full name',
        example: 'Nguyễn Văn A',
    })
    @IsString()
    @IsOptional()
    name?: string;

    @ApiPropertyOptional({
        description: 'User first name',
        example: faker.person.firstName(),
    })
    @IsString()
    @IsOptional()
    firstName?: string;

    @ApiPropertyOptional({
        description: 'User last name',
        example: faker.person.lastName(),
    })
    @IsString()
    @IsOptional()
    lastName?: string;

    @ApiPropertyOptional({
        description: 'User avatar URL',
    })
    @IsString()
    @IsOptional()
    avatar?: string;
}
