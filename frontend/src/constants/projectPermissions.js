export const PROJECT_PERMISSION = {
  PROJECT_READ: 'project.read',
  PROJECT_UPDATE: 'project.update',
  PROJECT_CLOSE: 'project.close',
  PROJECT_POLICY_MANAGE: 'project.policy.manage',

  MEMBER_LIST: 'member.list',
  MEMBER_INVITE: 'member.invite',
  MEMBER_ROLE_ASSIGN: 'member.role.assign',
  MEMBER_REMOVE: 'member.remove',
  PROJECT_ROLE_MANAGE: 'project_role.manage',

  TASK_READ: 'task.read',
  TASK_CREATE: 'task.create',
  TASK_UPDATE: 'task.update',
  TASK_DELETE: 'task.delete',
  TASK_REOPEN: 'task.reopen',
  TASK_COMMENT: 'task.comment',
  KANBAN_MANAGE: 'kanban.manage',
  LABEL_MANAGE: 'label.manage',

  REQUIREMENT_MANAGE: 'requirement.manage',
  EVIDENCE_SUBMIT: 'evidence.submit',
  EVIDENCE_REVIEW: 'evidence.review',
  RESULT_SUBMIT: 'result.submit',
  RESULT_REVIEW: 'result.review',

  DOCUMENT_READ: 'document.read',
  DOCUMENT_UPLOAD: 'document.upload',
  DOCUMENT_DELETE: 'document.delete',

  ACTIVITY_READ: 'activity.read',
  ANALYTICS_READ: 'analytics.read',
  REPORT_READ: 'report.read',
  REPORT_READ_MEMBER: 'report.read.member',
  REPORT_MANAGE: 'report.manage',
};

export const ALL_PROJECT_PERMISSIONS = Object.values(PROJECT_PERMISSION);

export const DEFAULT_ROLE_PERMISSIONS = {
  OWNER: [...ALL_PROJECT_PERMISSIONS],
  MEMBER: [
    PROJECT_PERMISSION.PROJECT_READ,
    PROJECT_PERMISSION.MEMBER_LIST,
    PROJECT_PERMISSION.TASK_READ,
    PROJECT_PERMISSION.TASK_CREATE,
    PROJECT_PERMISSION.TASK_UPDATE,
    PROJECT_PERMISSION.TASK_COMMENT,
    PROJECT_PERMISSION.EVIDENCE_SUBMIT,
    PROJECT_PERMISSION.RESULT_SUBMIT,
    PROJECT_PERMISSION.DOCUMENT_READ,
    PROJECT_PERMISSION.DOCUMENT_UPLOAD,
    PROJECT_PERMISSION.ACTIVITY_READ,
    PROJECT_PERMISSION.ANALYTICS_READ,
    PROJECT_PERMISSION.REPORT_READ,
  ],
  VIEWER: [
    PROJECT_PERMISSION.PROJECT_READ,
    PROJECT_PERMISSION.MEMBER_LIST,
    PROJECT_PERMISSION.TASK_READ,
    PROJECT_PERMISSION.DOCUMENT_READ,
    PROJECT_PERMISSION.ACTIVITY_READ,
    PROJECT_PERMISSION.ANALYTICS_READ,
    PROJECT_PERMISSION.REPORT_READ,
  ],
};

export const PROJECT_SETTINGS_ANY_PERMISSIONS = [
  PROJECT_PERMISSION.PROJECT_READ,
  PROJECT_PERMISSION.PROJECT_UPDATE,
  PROJECT_PERMISSION.PROJECT_CLOSE,
  PROJECT_PERMISSION.PROJECT_POLICY_MANAGE,
  PROJECT_PERMISSION.MEMBER_LIST,
  PROJECT_PERMISSION.MEMBER_INVITE,
  PROJECT_PERMISSION.MEMBER_ROLE_ASSIGN,
  PROJECT_PERMISSION.MEMBER_REMOVE,
  PROJECT_PERMISSION.PROJECT_ROLE_MANAGE,
  PROJECT_PERMISSION.KANBAN_MANAGE,
  PROJECT_PERMISSION.LABEL_MANAGE,
];

export function checkProjectPermission(permissions, required, mode = 'any') {
  if (!required) return true;
  const requiredList = Array.isArray(required) ? required : [required];
  if (requiredList.length === 0) return true;
  const permSet = new Set(Array.isArray(permissions) ? permissions : []);
  if (mode === 'all') {
    return requiredList.every((code) => permSet.has(code));
  }
  return requiredList.some((code) => permSet.has(code));
}

export function getDefaultPermissionsForRole(role) {
  if (role === 'OWNER') return [...DEFAULT_ROLE_PERMISSIONS.OWNER];
  if (role === 'MEMBER') return [...DEFAULT_ROLE_PERMISSIONS.MEMBER];
  if (role === 'VIEWER') return [...DEFAULT_ROLE_PERMISSIONS.VIEWER];
  return [];
}

