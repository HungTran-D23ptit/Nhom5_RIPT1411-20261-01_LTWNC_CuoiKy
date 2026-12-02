import { ProjectAccessContext, ProjectRole } from '../../common/access/project-access.types';

/**
 * Chính sách quyền tập trung cho các tính năng Work 40–46.
 * board-service hiện chỉ nhận vai trò dự án từ workspace (`members/me`), nên tạm ánh xạ theo vai trò
 * tại MỘT chỗ duy nhất này. Khi Hưng có endpoint quyền hiệu lực theo dự án, chỉ cần thay file này.
 */
export const WORK_ROLES = {
  /** Thành viên có quyền ghi (bấm giờ, báo blocker, xin gia hạn — còn kiểm tra thêm là người phụ trách). */
  contributors: [ProjectRole.OWNER, ProjectRole.MEMBER],
  /** Quản lý dự án: duyệt gia hạn, quản lý yêu cầu. */
  managers: [ProjectRole.OWNER],
} as const;

export function isManager(access: Pick<ProjectAccessContext, 'role'>): boolean {
  return (WORK_ROLES.managers as readonly ProjectRole[]).includes(access.role);
}

export function isContributor(access: Pick<ProjectAccessContext, 'role'>): boolean {
  return (WORK_ROLES.contributors as readonly ProjectRole[]).includes(access.role);
}
