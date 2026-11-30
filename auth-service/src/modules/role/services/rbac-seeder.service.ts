import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { PermissionEntity, PermissionDocument } from '../schemas/permission.schema';
import { PermissionGroupEntity, PermissionGroupDocument } from '../schemas/permission-group.schema';
import { PermissionTypeEntity, PermissionTypeDocument } from '../schemas/permission-type.schema';
import { RoleEntity, RoleDocument } from '../schemas/role.schema';
import { PERMISSION } from '../constants/role.constants';

@Injectable()
export class RbacSeederService implements OnModuleInit {
    private readonly logger = new Logger(RbacSeederService.name);

    constructor(
        @InjectModel(PermissionEntity.name)
        private readonly permissionModel: Model<PermissionDocument>,
        @InjectModel(PermissionGroupEntity.name)
        private readonly permissionGroupModel: Model<PermissionGroupDocument>,
        @InjectModel(PermissionTypeEntity.name)
        private readonly permissionTypeModel: Model<PermissionTypeDocument>,
        @InjectModel(RoleEntity.name)
        private readonly roleModel: Model<RoleDocument>,
    ) {}

    async onModuleInit(): Promise<void> {
        try {
            await this.seedPermissionTypes();
            await this.seedPermissionGroups();
            await this.seedPermissions();
            await this.seedRoles();
            this.logger.log('RBAC permissions and roles initialized');
        } catch (error) {
            this.logger.error('Failed to initialize RBAC permissions and roles', error);
        }
    }

    private async seedPermissionTypes(): Promise<void> {
        const types = [
            { code: 'list', name: 'Xem danh sách', position: 1 },
            { code: 'read', name: 'Xem chi tiết', position: 2 },
            { code: 'create', name: 'Tạo mới', position: 3 },
            { code: 'update', name: 'Chỉnh sửa', position: 4 },
            { code: 'delete', name: 'Xoá', position: 5 },
        ];

        for (const item of types) {
            await this.permissionTypeModel.findOneAndUpdate(
                { code: item.code },
                { $set: item },
                { upsert: true, new: true },
            );
        }
    }

    private async seedPermissionGroups(): Promise<void> {
        const groups = [
            { code: 'role-management', name: 'Quản lý vai trò', position: 1 },
            { code: 'permission-management', name: 'Quản lý quyền hạn', position: 2 },
            { code: 'user-management', name: 'Quản lý người dùng', position: 3 },
            { code: 'workspace-management', name: 'Quản lý không gian làm việc', position: 4 },
            { code: 'board-management', name: 'Quản lý bảng Kanban', position: 5 },
            { code: 'task-management', name: 'Quản lý công việc & thẻ nhiệm vụ', position: 6 },
            { code: 'cycle-management', name: 'Quản lý chu kỳ phát triển', position: 7 },
            { code: 'analytics-management', name: 'Báo cáo & thống kê', position: 8 },
            { code: 'activity-management', name: 'Nhật ký hoạt động', position: 9 },
        ];

        for (const item of groups) {
            await this.permissionGroupModel.findOneAndUpdate(
                { code: item.code },
                { $set: item },
                { upsert: true, new: true },
            );
        }
    }

    private async seedPermissions(): Promise<void> {
        const permissions = [
            {
                code: PERMISSION.SUPER_ADMIN,
                description: 'Quyền truy cập tất cả tính năng trong hệ thống',
                permission_group_code: null,
                permission_type_code: null,
            },

            { code: PERMISSION.LIST_ROLE, description: 'Xem danh sách vai trò', permission_group_code: 'role-management', permission_type_code: 'list' },
            { code: PERMISSION.READ_ROLE, description: 'Xem chi tiết vai trò', permission_group_code: 'role-management', permission_type_code: 'read' },
            { code: PERMISSION.CREATE_ROLE, description: 'Tạo mới vai trò', permission_group_code: 'role-management', permission_type_code: 'create' },
            { code: PERMISSION.UPDATE_ROLE, description: 'Chỉnh sửa vai trò', permission_group_code: 'role-management', permission_type_code: 'update' },
            { code: PERMISSION.DELETE_ROLE, description: 'Xoá vai trò', permission_group_code: 'role-management', permission_type_code: 'delete' },

            { code: PERMISSION.UPDATE_PERMISSION_FOR_ROLE, description: 'Chỉnh sửa quyền cho vai trò', permission_group_code: 'permission-management', permission_type_code: 'update' },

            { code: PERMISSION.LIST_USER, description: 'Xem danh sách người dùng', permission_group_code: 'user-management', permission_type_code: 'list' },
            { code: PERMISSION.READ_USER, description: 'Xem chi tiết người dùng', permission_group_code: 'user-management', permission_type_code: 'read' },
            { code: PERMISSION.CREATE_USER, description: 'Tạo mới người dùng', permission_group_code: 'user-management', permission_type_code: 'create' },
            { code: PERMISSION.UPDATE_USER, description: 'Chỉnh sửa người dùng', permission_group_code: 'user-management', permission_type_code: 'update' },
            { code: PERMISSION.DELETE_USER, description: 'Xoá người dùng', permission_group_code: 'user-management', permission_type_code: 'delete' },

            { code: PERMISSION.LIST_WORKSPACE, description: 'Xem danh sách không gian làm việc', permission_group_code: 'workspace-management', permission_type_code: 'list' },
            { code: PERMISSION.READ_WORKSPACE, description: 'Xem chi tiết không gian làm việc', permission_group_code: 'workspace-management', permission_type_code: 'read' },
            { code: PERMISSION.CREATE_WORKSPACE, description: 'Tạo mới không gian làm việc', permission_group_code: 'workspace-management', permission_type_code: 'create' },
            { code: PERMISSION.UPDATE_WORKSPACE, description: 'Chỉnh sửa không gian làm việc', permission_group_code: 'workspace-management', permission_type_code: 'update' },
            { code: PERMISSION.DELETE_WORKSPACE, description: 'Xoá không gian làm việc', permission_group_code: 'workspace-management', permission_type_code: 'delete' },

            { code: PERMISSION.LIST_BOARD, description: 'Xem danh sách bảng Kanban', permission_group_code: 'board-management', permission_type_code: 'list' },
            { code: PERMISSION.READ_BOARD, description: 'Xem chi tiết bảng Kanban', permission_group_code: 'board-management', permission_type_code: 'read' },
            { code: PERMISSION.CREATE_BOARD, description: 'Tạo mới bảng Kanban', permission_group_code: 'board-management', permission_type_code: 'create' },
            { code: PERMISSION.UPDATE_BOARD, description: 'Chỉnh sửa bảng Kanban', permission_group_code: 'board-management', permission_type_code: 'update' },
            { code: PERMISSION.DELETE_BOARD, description: 'Xoá bảng Kanban', permission_group_code: 'board-management', permission_type_code: 'delete' },

            { code: PERMISSION.LIST_TASK, description: 'Xem danh sách thẻ nhiệm vụ', permission_group_code: 'task-management', permission_type_code: 'list' },
            { code: PERMISSION.READ_TASK, description: 'Xem chi tiết thẻ nhiệm vụ', permission_group_code: 'task-management', permission_type_code: 'read' },
            { code: PERMISSION.CREATE_TASK, description: 'Tạo mới thẻ nhiệm vụ', permission_group_code: 'task-management', permission_type_code: 'create' },
            { code: PERMISSION.UPDATE_TASK, description: 'Chỉnh sửa thẻ nhiệm vụ', permission_group_code: 'task-management', permission_type_code: 'update' },
            { code: PERMISSION.DELETE_TASK, description: 'Xoá thẻ nhiệm vụ', permission_group_code: 'task-management', permission_type_code: 'delete' },

            { code: PERMISSION.LIST_CYCLE, description: 'Xem danh sách chu kỳ', permission_group_code: 'cycle-management', permission_type_code: 'list' },
            { code: PERMISSION.READ_CYCLE, description: 'Xem chi tiết chu kỳ', permission_group_code: 'cycle-management', permission_type_code: 'read' },
            { code: PERMISSION.CREATE_CYCLE, description: 'Tạo mới chu kỳ', permission_group_code: 'cycle-management', permission_type_code: 'create' },
            { code: PERMISSION.UPDATE_CYCLE, description: 'Chỉnh sửa chu kỳ', permission_group_code: 'cycle-management', permission_type_code: 'update' },
            { code: PERMISSION.DELETE_CYCLE, description: 'Xoá chu kỳ', permission_group_code: 'cycle-management', permission_type_code: 'delete' },

            { code: PERMISSION.READ_ANALYTICS, description: 'Xem báo cáo thống kê', permission_group_code: 'analytics-management', permission_type_code: 'read' },
            { code: PERMISSION.LIST_ACTIVITY, description: 'Xem nhật ký hoạt động', permission_group_code: 'activity-management', permission_type_code: 'list' },
        ];

        for (const item of permissions) {
            await this.permissionModel.findOneAndUpdate(
                { code: item.code },
                { $set: item },
                { upsert: true, new: true },
            );
        }
    }

    private async seedRoles(): Promise<void> {
        const superAdminPerm = await this.permissionModel.findOne({ code: PERMISSION.SUPER_ADMIN }).lean().exec();

        await this.roleModel.findOneAndUpdate(
            { code: 'super-admin' },
            {
                $set: {
                    name: 'Super Admin',
                    code: 'super-admin',
                    description: 'Có toàn quyền trong toàn bộ hệ thống Groupwork',
                    can_edit: false,
                    can_delete: false,
                    permission_ids: superAdminPerm ? [superAdminPerm._id] : [],
                },
            },
            { upsert: true, new: true },
        );

        const allNonSuperPerms = await this.permissionModel
            .find({ code: { $ne: PERMISSION.SUPER_ADMIN } })
            .lean()
            .exec();
        const allPermIds = allNonSuperPerms.map((p) => p._id);

        await this.roleModel.findOneAndUpdate(
            { code: 'admin' },
            {
                $set: {
                    name: 'Admin',
                    code: 'admin',
                    description: 'Quản trị viên hệ thống với toàn bộ quyền quản trị',
                    can_edit: true,
                    can_delete: false,
                    permission_ids: allPermIds,
                },
            },
            { upsert: true, new: true },
        );

        const pmPerms = await this.permissionModel
            .find({
                code: {
                    $in: [
                        PERMISSION.LIST_WORKSPACE, PERMISSION.READ_WORKSPACE,
                        PERMISSION.LIST_BOARD, PERMISSION.READ_BOARD, PERMISSION.CREATE_BOARD, PERMISSION.UPDATE_BOARD,
                        PERMISSION.LIST_TASK, PERMISSION.READ_TASK, PERMISSION.CREATE_TASK, PERMISSION.UPDATE_TASK, PERMISSION.DELETE_TASK,
                        PERMISSION.LIST_CYCLE, PERMISSION.READ_CYCLE, PERMISSION.CREATE_CYCLE, PERMISSION.UPDATE_CYCLE,
                        PERMISSION.READ_ANALYTICS, PERMISSION.LIST_ACTIVITY,
                    ],
                },
            })
            .lean()
            .exec();

        await this.roleModel.findOneAndUpdate(
            { code: 'project-manager' },
            {
                $set: {
                    name: 'Quản lý dự án',
                    code: 'project-manager',
                    description: 'Quản lý tiến độ dự án, chu kỳ, công việc và theo dõi thống kê',
                    can_edit: true,
                    can_delete: true,
                    permission_ids: pmPerms.map((p) => p._id),
                },
            },
            { upsert: true, new: true },
        );

        const memberPerms = await this.permissionModel
            .find({
                code: {
                    $in: [
                        PERMISSION.LIST_BOARD, PERMISSION.READ_BOARD,
                        PERMISSION.LIST_TASK, PERMISSION.READ_TASK, PERMISSION.CREATE_TASK, PERMISSION.UPDATE_TASK,
                        PERMISSION.LIST_CYCLE, PERMISSION.READ_CYCLE,
                    ],
                },
            })
            .lean()
            .exec();

        await this.roleModel.findOneAndUpdate(
            { code: 'member' },
            {
                $set: {
                    name: 'Thành viên',
                    code: 'member',
                    description: 'Thành viên tham gia thực hiện nhiệm vụ và báo cáo công việc',
                    can_edit: true,
                    can_delete: true,
                    permission_ids: memberPerms.map((p) => p._id),
                },
            },
            { upsert: true, new: true },
        );

        const viewerPerms = await this.permissionModel
            .find({
                code: {
                    $in: [
                        PERMISSION.LIST_BOARD, PERMISSION.READ_BOARD,
                        PERMISSION.LIST_TASK, PERMISSION.READ_TASK,
                        PERMISSION.LIST_CYCLE, PERMISSION.READ_CYCLE,
                    ],
                },
            })
            .lean()
            .exec();

        await this.roleModel.findOneAndUpdate(
            { code: 'viewer' },
            {
                $set: {
                    name: 'Người xem',
                    code: 'viewer',
                    description: 'Chỉ có quyền xem thông tin công việc, không có quyền chỉnh sửa',
                    can_edit: true,
                    can_delete: true,
                    permission_ids: viewerPerms.map((p) => p._id),
                },
            },
            { upsert: true, new: true },
        );
    }
}

