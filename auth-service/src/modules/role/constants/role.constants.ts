export const PERMISSION = {
    SUPER_ADMIN: 'super-admin',

    LIST_ROLE: 'list-role',
    CREATE_ROLE: 'create-role',
    UPDATE_ROLE: 'update-role',
    DELETE_ROLE: 'delete-role',
    READ_ROLE: 'read-role',

    UPDATE_PERMISSION_FOR_ROLE: 'update-permission-for-role',

    LIST_USER: 'list-user',
    CREATE_USER: 'create-user',
    UPDATE_USER: 'update-user',
    DELETE_USER: 'delete-user',
    READ_USER: 'read-user',

    LIST_WORKSPACE: 'list-workspace',
    CREATE_WORKSPACE: 'create-workspace',
    UPDATE_WORKSPACE: 'update-workspace',
    DELETE_WORKSPACE: 'delete-workspace',
    READ_WORKSPACE: 'read-workspace',

    LIST_BOARD: 'list-board',
    CREATE_BOARD: 'create-board',
    UPDATE_BOARD: 'update-board',
    DELETE_BOARD: 'delete-board',
    READ_BOARD: 'read-board',

    LIST_TASK: 'list-task',
    CREATE_TASK: 'create-task',
    UPDATE_TASK: 'update-task',
    DELETE_TASK: 'delete-task',
    READ_TASK: 'read-task',

    LIST_CYCLE: 'list-cycle',
    CREATE_CYCLE: 'create-cycle',
    UPDATE_CYCLE: 'update-cycle',
    DELETE_CYCLE: 'delete-cycle',
    READ_CYCLE: 'read-cycle',

    READ_ANALYTICS: 'read-analytics',
    LIST_ACTIVITY: 'list-activity',
} as const;

export type PermissionCode = (typeof PERMISSION)[keyof typeof PERMISSION];

export const PERMISSIONS_DECORATOR_KEY = 'PERMISSIONS_DECORATOR_KEY';

