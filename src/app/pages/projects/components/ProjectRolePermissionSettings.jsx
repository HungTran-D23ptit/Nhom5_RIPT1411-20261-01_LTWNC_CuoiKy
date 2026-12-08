import { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheckIcon,
  PlusIcon,
  PencilSquareIcon,
  TrashIcon,
  KeyIcon,
  UsersIcon,
  LockClosedIcon,
} from '@heroicons/react/24/outline';
import { toast } from 'sonner';
import {
  assignProjectMemberRole,
  createProjectRole,
  deleteProjectRole,
  getProjectMembers,
  getProjectPermissionCatalog,
  getProjectRoles,
  getProjects,
  updateProjectRole,
} from 'api/project-roles.api';
import { PlaneDropdown } from './PlaneDropdown';
import { PlaneConfirmModal } from './PlaneConfirmModal';
import { useProject } from '../context/ProjectContext';
import { PROJECT_PERMISSION } from 'constants/projectPermissions';

export default function ProjectRolePermissionSettings({ externalProjectId }) {
  const {
    hasProjectPermission,
    isProjectClosed,
    refreshMyProjectMembership,
  } = useProject();
  const canManageRoles =
    hasProjectPermission(PROJECT_PERMISSION.PROJECT_ROLE_MANAGE) && !isProjectClosed;
  const canListMembers = hasProjectPermission(PROJECT_PERMISSION.MEMBER_LIST);
  const canAssignRole =
    hasProjectPermission(PROJECT_PERMISSION.MEMBER_ROLE_ASSIGN) && !isProjectClosed;
  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState(
    externalProjectId || localStorage.getItem('activeBackendProjectId') || '',
  );
  const [catalogGroups, setCatalogGroups] = useState([]);
  const [roles, setRoles] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState(null);
  const [roleName, setRoleName] = useState('');
  const [roleDesc, setRoleDesc] = useState('');
  const [selectedPerms, setSelectedPerms] = useState([]);
  const [saving, setSaving] = useState(false);

  const loadInitialData = useCallback(async () => {
    setLoading(true);
    try {
      const [projRes, catRes] = await Promise.all([
        getProjects(),
        getProjectPermissionCatalog(),
      ]);
      const projList = projRes?.data?.data || [];
      const groups = catRes?.data?.data?.groups || [];
      setCatalogGroups(Array.isArray(groups) ? groups : []);
      if (Array.isArray(projList)) {
        setProjects(projList);
        if (projList.length > 0) {
          setSelectedProjectId((prev) => prev || projList[0]._id);
        }
      }
    } catch (error) {
      toast.error(
        error?.response?.data?.message || 'Không thể tải danh sách dự án và danh mục quyền',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const loadProjectData = useCallback(async (projectId) => {
    if (!projectId) return;
    setLoading(true);
    try {
      const [rolesRes, membersRes] = await Promise.all([
        getProjectRoles(projectId),
        canListMembers
          ? getProjectMembers(projectId)
          : Promise.resolve({ data: { data: { members: [] } } }),
      ]);
      setRoles(Array.isArray(rolesRes?.data?.data) ? rolesRes.data.data : []);
      setMembers(
        Array.isArray(membersRes?.data?.data?.members)
          ? membersRes.data.data.members
          : [],
      );
    } catch (error) {
      toast.error(
        error?.response?.data?.message || 'Không thể tải danh sách vai trò của dự án',
      );
    } finally {
      setLoading(false);
    }
  }, [canListMembers]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  useEffect(() => {
    if (externalProjectId) {
      setSelectedProjectId(externalProjectId);
    }
  }, [externalProjectId]);

  useEffect(() => {
    if (selectedProjectId) {
      loadProjectData(selectedProjectId);
    }
  }, [selectedProjectId, loadProjectData]);

  const openCreateModal = () => {
    setEditingRole(null);
    setRoleName('');
    setRoleDesc('');
    setSelectedPerms(['project.read', 'task.read']);
    setIsModalOpen(true);
  };

  const openEditModal = (role) => {
    setEditingRole(role);
    setRoleName(role.name || '');
    setRoleDesc(role.description || '');
    setSelectedPerms(Array.isArray(role.permissions) ? [...role.permissions] : []);
    setIsModalOpen(true);
  };

  const togglePermission = (code) => {
    if (code === 'project.read') return;
    setSelectedPerms((prev) =>
      prev.includes(code) ? prev.filter((item) => item !== code) : [...prev, code],
    );
  };

  const toggleGroupPermissions = (group) => {
    const groupCodes = group.permissions.map((p) => p.code);
    const allSelected = groupCodes.every((c) => selectedPerms.includes(c));
    if (allSelected) {
      setSelectedPerms((prev) =>
        prev.filter((c) => c === 'project.read' || !groupCodes.includes(c)),
      );
    } else {
      setSelectedPerms((prev) => [...new Set([...prev, ...groupCodes])]);
    }
  };

  const handleSaveRole = async (e) => {
    e.preventDefault();
    if (!selectedProjectId || !roleName.trim()) return;
    setSaving(true);
    try {
      const payload = {
        name: roleName.trim(),
        description: roleDesc.trim(),
        permissions: selectedPerms,
      };
      if (editingRole) {
        const res = await updateProjectRole(
          selectedProjectId,
          editingRole._id,
          payload,
        );
        toast.success(res?.data?.message || 'Cập nhật vai trò dự án thành công');
      } else {
        const res = await createProjectRole(selectedProjectId, payload);
        toast.success(res?.data?.message || 'Tạo vai trò dự án thành công');
      }
      setIsModalOpen(false);
      await loadProjectData(selectedProjectId);
      await refreshMyProjectMembership();
    } catch (error) {
      toast.error(error?.response?.data?.message || 'Lưu vai trò dự án thất bại');
    } finally {
      setSaving(false);
    }
  };

  const [deletingRole, setDeletingRole] = useState(null);
  const [deletingLoading, setDeletingLoading] = useState(false);

  const handleDeleteRole = (role) => {
    if (!selectedProjectId) return;
    setDeletingRole(role);
  };

  const handleConfirmDeleteRole = async () => {
    if (!selectedProjectId || !deletingRole) return;
    setDeletingLoading(true);
    try {
      const res = await deleteProjectRole(selectedProjectId, deletingRole._id);
      toast.success(res?.data?.message || 'Xóa vai trò dự án thành công');
      await loadProjectData(selectedProjectId);
      await refreshMyProjectMembership();
      setDeletingRole(null);
    } catch (error) {
      toast.error(error?.response?.data?.message || 'Không thể xóa vai trò này');
    } finally {
      setDeletingLoading(false);
    }
  };

  const handleChangeMemberRole = async (memberUserId, newProjectRoleId) => {
    if (!selectedProjectId || !newProjectRoleId) return;
    try {
      const res = await assignProjectMemberRole(selectedProjectId, memberUserId, {
        projectRoleId: newProjectRoleId,
      });
      toast.success(res?.data?.message || 'Đổi vai trò thành viên thành công');
      await loadProjectData(selectedProjectId);
      await refreshMyProjectMembership();
    } catch (error) {
      toast.error(
        error?.response?.data?.message || 'Không thể cập nhật vai trò thành viên',
      );
    }
  };

  const assignableRoles = roles.filter((r) => !r.isProtected && r.baseRole !== 'OWNER');

  return (
    <div className="space-y-6">
      <div className="p-6 rounded-xl border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#0c111d] shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[#0f172a] dark:text-[#f8fafc] flex items-center gap-2">
              <ShieldCheckIcon className="w-4 h-4 text-[#3f76ff]" />
              <span>Vai trò & Phân quyền theo dự án (Project-Scoped RBAC)</span>
            </h3>
            <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-1">
              Bộ quyền được chuẩn hóa dùng chung toàn hệ thống; mỗi dự án tự tạo các vai trò riêng và chọn quyền tương ứng.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <PlaneDropdown
              value={selectedProjectId}
              onChange={setSelectedProjectId}
              variant="select"
              placeholder="Chưa có dự án nào"
              searchPlaceholder="Tìm dự án..."
              className="min-w-[200px]"
              dropdownWidth="w-64"
              align="right"
              triggerClassName="h-9 py-1.5 rounded-lg"
              disabled={projects.length === 0}
              options={projects.map((p) => ({
                value: p._id,
                label: p.name,
                badge: p.identifier,
              }))}
            />

            {canManageRoles && (
              <button
                type="button"
                disabled={!selectedProjectId}
                onClick={openCreateModal}
                className="h-9 px-3 rounded-lg bg-[#3f76ff] hover:bg-[#2b64f3] disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <PlusIcon className="w-4 h-4" />
                <span>Tạo vai trò dự án</span>
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="py-10 text-center text-xs text-[#64748b]">
            Đang tải dữ liệu phân quyền dự án...
          </div>
        ) : !selectedProjectId ? (
          <div className="py-8 text-center text-xs text-[#64748b] border border-dashed border-[#cbd5e1] dark:border-[#1e293b] rounded-lg">
            Bạn chưa tham gia dự án nào trên máy chủ. Hãy tạo dự án qua API <code className="font-mono">POST /api/projects</code> để cấu hình vai trò riêng cho dự án.
          </div>
        ) : (
          <div className="divide-y divide-[#e2e8f0] dark:divide-[#1e293b]">
            {roles.map((role) => (
              <div
                key={role._id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc]">
                      {role.name}
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#f1f5f9] dark:bg-[#1e293b] text-[#475569] dark:text-[#cbd5e1]">
                      {role.code}
                    </span>
                    {role.isProtected && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                        <LockClosedIcon className="w-3 h-3" />
                        Bảo vệ
                      </span>
                    )}
                    {role.isSystem && !role.isProtected && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">
                        Mặc định
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                    {role.description || 'Vai trò tùy chỉnh của dự án'} ·{' '}
                    <span className="font-semibold text-[#0f172a] dark:text-[#e2e8f0]">
                      {(role.permissions || []).length} quyền
                    </span>{' '}
                    · {role.memberCount ?? 0} thành viên
                  </p>
                </div>

                {canManageRoles && (
                  <div className="flex items-center gap-2 shrink-0">
                    {!role.isProtected && (
                      <button
                        type="button"
                        onClick={() => openEditModal(role)}
                        className="h-8 px-2.5 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b] text-xs font-medium text-[#0f172a] dark:text-[#f8fafc] flex items-center gap-1 cursor-pointer"
                      >
                        <KeyIcon className="w-3.5 h-3.5 text-[#3f76ff]" />
                        <span>Phân quyền</span>
                      </button>
                    )}
                    {!role.isSystem && !role.isProtected && (
                      <button
                        type="button"
                        onClick={() => handleDeleteRole(role)}
                        className="h-8 px-2.5 rounded-lg border border-red-200 dark:border-red-900/50 hover:bg-red-50 dark:hover:bg-red-900/20 text-xs font-medium text-red-600 flex items-center gap-1 cursor-pointer"
                      >
                        <TrashIcon className="w-3.5 h-3.5" />
                        <span>Xóa</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {canListMembers && selectedProjectId && members.length > 0 && (
        <div className="p-6 rounded-xl border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#0c111d] shadow-2xs space-y-4">
          <h4 className="text-sm font-bold text-[#0f172a] dark:text-[#f8fafc] flex items-center gap-2">
            <UsersIcon className="w-4 h-4 text-[#3f76ff]" />
            <span>Gán vai trò cho thành viên dự án ({members.length})</span>
          </h4>
          <div className="divide-y divide-[#e2e8f0] dark:divide-[#1e293b]">
            {members.map((member) => (
              <div
                key={member.userId}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <p className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc]">
                    {member.displayName || member.userId}
                  </p>
                  <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                    {member.email || member.userId}
                  </p>
                </div>

                {member.role === 'OWNER' ? (
                  <span className="text-[11px] font-semibold px-3 py-1 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                    {member.roleName || 'Chủ dự án (Owner)'}
                  </span>
                ) : canAssignRole ? (
                  <PlaneDropdown
                    value={member.projectRoleId || ''}
                    onChange={(val) => handleChangeMemberRole(member.userId, val)}
                    variant="select"
                    showSearch={false}
                    align="right"
                    className="min-w-[150px]"
                    dropdownWidth="w-52"
                    triggerClassName="h-8 py-1 rounded-lg"
                    placeholder="Chọn vai trò"
                    options={assignableRoles.map((r) => ({
                      value: r._id,
                      label: r.name,
                      badge: r.code,
                    }))}
                  />
                ) : (
                  <span className="text-[11px] font-semibold px-3 py-1 rounded-full bg-[#f1f5f9] text-[#475569] dark:bg-[#1e293b] dark:text-[#cbd5e1]">
                    {member.roleName || member.role}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {canManageRoles && isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <form
            onSubmit={handleSaveRole}
            className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-[#0c111d] border border-[#e2e8f0] dark:border-[#1e293b] shadow-2xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-[#e2e8f0] dark:border-[#1e293b] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <PencilSquareIcon className="w-5 h-5 text-[#3f76ff]" />
                <h4 className="text-sm font-bold text-[#0f172a] dark:text-[#f8fafc]">
                  {editingRole
                    ? `Chỉnh sửa vai trò: ${editingRole.name}`
                    : 'Tạo vai trò tùy chỉnh cho dự án'}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-xs text-[#64748b] hover:text-[#0f172a] dark:hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 flex-1">
              <div>
                <label className="text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] block mb-1">
                  Tên vai trò *
                </label>
                <input
                  type="text"
                  required
                  value={roleName}
                  onChange={(e) => setRoleName(e.target.value)}
                  placeholder="Ví dụ: QA Reviewer, Tech Lead, Thư ký dự án..."
                  className="w-full h-9 rounded-lg border border-[#e2e8f0] bg-[#fbfcfd] dark:border-[#1e293b] dark:bg-[#131b2e] px-3 text-xs text-[#0f172a] dark:text-[#f8fafc]"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] block mb-1">
                  Mô tả vai trò
                </label>
                <input
                  type="text"
                  value={roleDesc}
                  onChange={(e) => setRoleDesc(e.target.value)}
                  placeholder="Mô tả ngắn trách nhiệm của vai trò trong dự án"
                  className="w-full h-9 rounded-lg border border-[#e2e8f0] bg-[#fbfcfd] dark:border-[#1e293b] dark:bg-[#131b2e] px-3 text-xs text-[#0f172a] dark:text-[#f8fafc]"
                />
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc]">
                    Chọn quyền hạn ({selectedPerms.length} quyền đã chọn)
                  </span>
                </div>

                {catalogGroups.map((group) => {
                  const allGroupChecked = group.permissions.every((p) =>
                    selectedPerms.includes(p.code),
                  );
                  return (
                    <div
                      key={group.code}
                      className="rounded-xl border border-[#e2e8f0] dark:border-[#1e293b] overflow-hidden"
                    >
                      <div className="px-4 py-2.5 bg-[#f8fafc] dark:bg-[#131b2e] flex items-center justify-between">
                        <span className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc]">
                          {group.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleGroupPermissions(group)}
                          className="text-[11px] font-semibold text-[#3f76ff] hover:underline cursor-pointer"
                        >
                          {allGroupChecked ? 'Bỏ chọn nhóm' : 'Chọn cả nhóm'}
                        </button>
                      </div>
                      <div className="p-3 grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {group.permissions.map((perm) => {
                          const checked = selectedPerms.includes(perm.code);
                          const locked = perm.code === 'project.read';
                          return (
                            <label
                              key={perm.code}
                              className={`flex items-start gap-2.5 p-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                                checked
                                  ? 'border-[#3f76ff]/50 bg-[#3f76ff]/5'
                                  : 'border-[#e2e8f0] dark:border-[#1e293b]'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={locked}
                                onChange={() => togglePermission(perm.code)}
                                className="mt-0.5 rounded border-[#cbd5e1] text-[#3f76ff]"
                              />
                              <div>
                                <div className="font-semibold text-[#0f172a] dark:text-[#f8fafc]">
                                  {perm.name}
                                </div>
                                <div className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                                  {perm.description}
                                </div>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="px-6 py-3.5 border-t border-[#e2e8f0] dark:border-[#1e293b] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] text-xs font-semibold text-[#64748b] dark:text-[#94a3b8] cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-[#3f76ff] hover:bg-[#2b64f3] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
              >
                {saving ? 'Đang lưu...' : editingRole ? 'Lưu thay đổi' : 'Tạo vai trò'}
              </button>
            </div>
          </form>
        </div>
      )}

      <PlaneConfirmModal
        open={Boolean(deletingRole)}
        title="Xóa vai trò dự án"
        description={
          deletingRole
            ? `Bạn có chắc chắn muốn xóa vai trò "${deletingRole.name}" khỏi dự án này không?`
            : ''
        }
        confirmText="Xóa vai trò"
        tone="danger"
        loading={deletingLoading}
        onConfirm={handleConfirmDeleteRole}
        onClose={() => setDeletingRole(null)}
      />
    </div>
  );
}

