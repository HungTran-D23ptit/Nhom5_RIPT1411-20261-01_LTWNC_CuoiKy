import { Injectable, Optional } from '@nestjs/common';
import { DatabaseService } from 'src/common/services/database.service';
import { RoleService } from 'src/modules/role/services/role.service';
import { PERMISSION } from 'src/modules/role/constants/role.constants';
import { UserResponseDto } from '../dtos/user.response.dto';

@Injectable()
export class UserAuthService {
    constructor(
        private readonly databaseService: DatabaseService,
        @Optional() private readonly roleService?: RoleService,
    ) {}

    private async attachPermissions(user: UserResponseDto | null): Promise<UserResponseDto | null> {
        if (!user) return null;
        let permissions: string[] = [];
        if (this.roleService) {
            if (user.role_ids && user.role_ids.length > 0) {
                permissions = await this.roleService.getPermissionsByRoleIds(user.role_ids);
            } else if (user.role !== 'ADMIN') {
                permissions = await this.roleService.getPermissionsByRoleCode('member');
            }
        }
        if (user.role === 'ADMIN' && !permissions.includes(PERMISSION.SUPER_ADMIN)) {
            permissions.unshift(PERMISSION.SUPER_ADMIN);
        }
        return {
            ...user,
            permissions,
        };
    }

    async getUserProfile(userId: string): Promise<UserResponseDto | null> {
        const user = await this.databaseService.userRepository.findById(userId);
        return this.attachPermissions(user);
    }

    async getUserProfileByEmail(email: string): Promise<UserResponseDto | null> {
        return this.databaseService.userRepository.findByEmail(email);
    }

    async updateUserProfile(userId: string, updateDto: any): Promise<UserResponseDto> {
        let firstName = updateDto.firstName?.trim();
        let lastName = updateDto.lastName?.trim();
        if (updateDto.name && !firstName && !lastName) {
            const parts = updateDto.name.trim().split(/\s+/);
            firstName = parts[0] || '';
            lastName = parts.slice(1).join(' ');
        }
        const updated = (await this.databaseService.userRepository.update(userId, {
            firstName,
            lastName,
            email: updateDto.email,
            phoneNumber: updateDto.phoneNumber,
            avatar: updateDto.avatar,
        })) as UserResponseDto;
        return (await this.attachPermissions(updated)) as UserResponseDto;
    }

    async updatePassword(userId: string, hashedPassword: string): Promise<UserResponseDto> {
        return this.databaseService.userRepository.update(userId, {
            password: hashedPassword,
        }) as Promise<UserResponseDto>;
    }

    async createUser(data: Partial<UserResponseDto>): Promise<UserResponseDto> {
        let roleIds = data.role_ids || [];
        if (roleIds.length === 0 && this.roleService) {
            const memberRole = await this.roleService.findRoleByCode('member');
            if (memberRole?._id) {
                roleIds = [memberRole._id.toString()];
            }
        }
        return this.databaseService.userRepository.create({
            email: data.email,
            firstName: data.firstName?.trim() || '',
            lastName: data.lastName?.trim() || '',
            phoneNumber: data.phoneNumber,
            avatar: data.avatar,
            password: data.password,
            role: data.role || 'USER',
            role_ids: roleIds,
        }) as Promise<UserResponseDto>;
    }
}
