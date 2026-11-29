import { useState, useEffect } from 'react';
import {
  ShieldCheckIcon,
  PlusIcon,
  PencilSquareIcon,
  TrashIcon,
  KeyIcon,
  MagnifyingGlassIcon,
} from '@heroicons/react/24/outline';
import { getRoles, deleteRole } from 'api/admin/role.api';
import { useAuthContext } from 'app/contexts/auth/context';
import { hasPermission } from 'utils/helper';
import { PERMISSION } from 'utils/constains';
import ModalPermission from './ModalPermission';
import ModalRoleForm from './ModalRoleForm';
import { toast } from 'sonner';

const DEFAULT_FALLBACK_ROLES = [
  {
    _id: 'default-super-admin',
    name: 'Super Admin',
    code: 'super-admin',
    description: 'Có toàn quyền trong toàn bộ hệ thống Groupwork',
    can_edit: false,
    can_delete: false,
    permission_ids: ['all'],
  },
  {
    _id: 'default-admin',
    name: 'Admin',
    code: 'admin',
    description: 'Quản trị viên hệ thống với toàn bộ quyền quản trị',
    can_edit: true,
    can_delete: false,
    permission_ids: [],
  },
  {
    _id: 'default-pm',
    name: 'Quản lý dự án',
    code: 'project-manager',
    description: 'Quản lý tiến độ dự án, chu kỳ, công việc và theo dõi thống kê',
    can_edit: true,
    can_delete: true,
    permission_ids: [],
  },
  {
    _id: 'default-member',
    name: 'Thành viên',
    code: 'member',
    description: 'Thành viên tham gia thực hiện nhiệm vụ và báo cáo công việc',
    can_edit: true,
    can_delete: true,
    permission_ids: [],
  },
  {
    _id: 'default-viewer',
    name: 'Người xem',
    code: 'viewer',
    description: 'Chỉ có quyền xem thông tin công việc, không có quyền chỉnh sửa',
    can_edit: true,
    can_delete: true,
    permission_ids: [],
  },
];

export default function RolePermissionSettings() {
  const { user } = useAuthContext();
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');

  const [activePermissionRole, setActivePermissionRole] = useState(null);
  const [activeFormRole, setActiveFormRole] = useState(null);
  const [isFormOpen, setIsFormOpen] = useState(false);

  const canCreate = hasPermission(user, [PERMISSION.CREATE_ROLE]);
  const canEdit = hasPermission(user, [PERMISSION.UPDATE_ROLE]);
  const canDelete = hasPermission(user, [PERMISSION.DELETE_ROLE]);
  const canUpdatePermission = hasPermission(user, [PERMISSION.UPDATE_PERMISSION_FOR_ROLE]);

  useEffect(() => {
    loadRoles();
  }, []);

  const loadRoles = async () => {
    setLoading(true);
    try {
      const res = await getRoles();
      const resData = res?.data?.data?.roles || res?.data?.roles || res?.data?.data || res?.data;
      if (Array.isArray(resData) && resData.length > 0) {
        setRoles(resData);
      } else {
        setRoles(DEFAULT_FALLBACK_ROLES);
      }
    } catch {
      setRoles(DEFAULT_FALLBACK_ROLES);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteRole = async (role) => {
    if (!role.can_delete || role.code === 'super-admin') {
      toast.error('Vai trò hệ thống không được phép xóa');
      return;
    }

    if (!window.confirm(`Bạn có chắc chắn muốn xóa vai trò "${role.name}" không?`)) {
      return;
    }

    try {
      await deleteRole(role._id || role.id);
      toast.success(`Đã xóa vai trò ${role.name}`);
      loadRoles();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Xóa vai trò thất bại');
    }
  };

  const filteredRoles = roles.filter((r) => {
    if (!search.trim()) return true;
    const term = search.trim().toLowerCase();
    return (
      r.name?.toLowerCase().includes(term) ||
      r.code?.toLowerCase().includes(term) ||
      r.description?.toLowerCase().includes(term)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-[#e2e8f0] dark:border-[#1e293b]">
        <div>
          <h3 className="text-sm font-bold text-[#0f172a] dark:text-[#f8fafc] flex items-center gap-2">
            <ShieldCheckIcon className="h-5 w-5 text-[#3f76ff]" />
            <span>Phân quyền & Vai trò theo chuẩn CIE</span>
          </h3>
          <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-1">
            Quản lý vai trò (Roles) và ma trận phân quyền chi tiết (Permissions Matrix) cho từng hành động
          </p>
        </div>

        {canCreate && (
          <button
            onClick={() => {
              setActiveFormRole(null);
              setIsFormOpen(true);
            }}
            className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#3f76ff] text-white text-xs font-semibold shadow-xs hover:bg-[#3465e0] cursor-pointer transition-colors"
          >
            <PlusIcon className="h-4 w-4 stroke-2" />
            <span>Thêm vai trò mới</span>
          </button>
        )}
      </div>

      <div className="relative max-w-sm">
        <MagnifyingGlassIcon className="absolute left-3 top-2.5 h-4 w-4 text-[#94a3b8]" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm vai trò theo tên, mã hoặc mô tả..."
          className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#131b2e] text-xs text-[#0f172a] dark:text-[#f8fafc] focus:outline-hidden focus:border-[#3f76ff]"
        />
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white dark:border-[#1e293b] dark:bg-[#0c111d] shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-[#f8fafc] dark:bg-[#131b2e] text-[#64748b] dark:text-[#94a3b8] border-b border-[#e2e8f0] dark:border-[#1e293b]">
              <tr>
                <th className="py-3 px-4 font-semibold">Tên vai trò</th>
                <th className="py-3 px-4 font-semibold">Mã định danh</th>
                <th className="py-3 px-4 font-semibold min-w-[240px]">Mô tả nhiệm vụ</th>
                <th className="py-3 px-4 font-semibold text-center">Số quyền hạn</th>
                <th className="py-3 px-4 font-semibold text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e2e8f0] dark:divide-[#1e293b]">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-[#64748b]">
                    Đang tải danh sách vai trò...
                  </td>
                </tr>
              ) : filteredRoles.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-[#64748b]">
                    Không tìm thấy vai trò nào phù hợp
                  </td>
                </tr>
              ) : (
                filteredRoles.map((role) => {
                  const permCount = role.code === 'super-admin' ? 'Tất cả' : (role.permission_ids || []).length;
                  return (
                    <tr
                      key={role._id || role.code}
                      className="hover:bg-[#f8fafc] dark:hover:bg-[#131b2e]/60 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="font-bold text-[#0f172a] dark:text-[#f8fafc] flex items-center gap-2">
                          <span>{role.name}</span>
                          {role.code === 'super-admin' && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#ef4444]/15 text-[#ef4444]">
                              Root
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <span className="font-mono text-[11px] px-2 py-0.5 rounded-md bg-[#f1f5f9] dark:bg-[#1e293b] text-[#64748b] dark:text-[#94a3b8]">
                          {role.code || 'custom'}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-[#64748b] dark:text-[#94a3b8]">
                        {role.description || '-'}
                      </td>

                      <td className="py-3 px-4 text-center">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full font-semibold text-[11px] ${
                            role.code === 'super-admin'
                              ? 'bg-[#3f76ff]/15 text-[#3f76ff]'
                              : 'bg-[#10b981]/15 text-[#10b981]'
                          }`}
                        >
                          {permCount} quyền
                        </span>
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {canUpdatePermission && (
                            <button
                              onClick={() => setActivePermissionRole(role)}
                              title="Chỉnh sửa ma trận phân quyền"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#3f76ff]/30 bg-[#3f76ff]/10 text-[#3f76ff] hover:bg-[#3f76ff] hover:text-white font-semibold text-[11px] cursor-pointer transition-colors"
                            >
                              <KeyIcon className="h-3.5 w-3.5 stroke-2" />
                              <span>Phân quyền</span>
                            </button>
                          )}

                          {canEdit && role.can_edit !== false && role.code !== 'super-admin' && (
                            <button
                              onClick={() => {
                                setActiveFormRole(role);
                                setIsFormOpen(true);
                              }}
                              title="Sửa thông tin vai trò"
                              className="p-1.5 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] text-[#64748b] hover:text-[#0f172a] hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b] cursor-pointer transition-colors"
                            >
                              <PencilSquareIcon className="h-3.5 w-3.5" />
                            </button>
                          )}

                          {canDelete && role.can_delete !== false && role.code !== 'super-admin' && (
                            <button
                              onClick={() => handleDeleteRole(role)}
                              title="Xóa vai trò"
                              className="p-1.5 rounded-lg border border-red-200 text-red-500 hover:bg-red-50 dark:border-red-900/50 dark:hover:bg-red-950/30 cursor-pointer transition-colors"
                            >
                              <TrashIcon className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ModalPermission
        open={Boolean(activePermissionRole)}
        role={activePermissionRole}
        onClose={() => setActivePermissionRole(null)}
        onSuccess={loadRoles}
      />

      <ModalRoleForm
        open={isFormOpen}
        role={activeFormRole}
        onClose={() => setIsFormOpen(false)}
        onSuccess={loadRoles}
      />
    </div>
  );
}

