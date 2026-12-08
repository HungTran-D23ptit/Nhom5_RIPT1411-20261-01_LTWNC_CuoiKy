import { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheckIcon,
  PlusIcon,
  PencilSquareIcon,
  TrashIcon,
  KeyIcon,
  MagnifyingGlassIcon,
  XMarkIcon,
  ArrowPathIcon,
} from '@heroicons/react/24/outline';
import { getRoles, deleteRole } from 'api/admin/role.api';
import { useAuthContext } from 'app/contexts/auth/context';
import { hasPermission } from 'utils/helper';
import { PERMISSION } from 'utils/constains';
import ModalPermission from './components/ModalPermission';
import ModalRoleForm from './components/ModalRoleForm';
import { PlaneDropdown } from './components/PlaneDropdown';
import { PlaneConfirmModal } from './components/PlaneConfirmModal';
import PermissionGuard from 'middleware/PermissionGuard';
import { toast } from 'sonner';

function RolesPageContent() {
  const { user } = useAuthContext();
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);

  const [activePermissionRole, setActivePermissionRole] = useState(null);
  const [activeFormRole, setActiveFormRole] = useState(null);
  const [isFormOpen, setIsFormOpen] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const loadRoles = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getRoles({
        page,
        limit,
        keyword: debouncedSearch || undefined,
      });
      const payload = res?.data?.data || res?.data || {};
      const list = Array.isArray(payload?.roles)
        ? payload.roles
        : Array.isArray(payload)
          ? payload
          : [];
      setRoles(list);
      setTotal(typeof payload?.total === 'number' ? payload.total : list.length);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Không thể tải danh sách vai trò');
      setRoles([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [page, limit, debouncedSearch]);

  useEffect(() => {
    loadRoles();
  }, [loadRoles]);

  const [deletingRole, setDeletingRole] = useState(null);
  const [deletingLoading, setDeletingLoading] = useState(false);

  const handleDeleteRole = (role) => {
    if (role.can_delete === false || role.code === 'super-admin') {
      toast.error('Vai trò hệ thống không được phép xóa');
      return;
    }
    setDeletingRole(role);
  };

  const handleConfirmDeleteRole = async () => {
    if (!deletingRole) return;
    setDeletingLoading(true);
    try {
      await deleteRole(deletingRole._id || deletingRole.id);
      toast.success(`Đã xóa vai trò ${deletingRole.name}`);
      setDeletingRole(null);
      loadRoles();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Xóa vai trò thất bại');
    } finally {
      setDeletingLoading(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / limit));
  const startIndex = (page - 1) * limit;

  const canCreate = hasPermission(user, [PERMISSION.CREATE_ROLE]);
  const canEdit = hasPermission(user, [PERMISSION.UPDATE_ROLE]);
  const canDelete = hasPermission(user, [PERMISSION.DELETE_ROLE]);
  const canUpdatePermission = hasPermission(user, [PERMISSION.UPDATE_PERMISSION_FOR_ROLE]);

  return (
    <div className="h-full w-full overflow-y-auto bg-[#f8fafc] dark:bg-[#0c111d] p-4 sm:p-6 select-none">
      <div className="max-w-6xl mx-auto space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#3f76ff]/10 text-[#3f76ff] shrink-0">
              <ShieldCheckIcon className="h-6 w-6 stroke-[1.9]" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#0f172a] dark:text-[#f8fafc]">
                Quản lý vai trò & Phân quyền (RBAC)
              </h1>
              <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                Quản lý danh sách vai trò và cấu hình ma trận quyền hạn chi tiết theo phân hệ
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadRoles}
              className="flex h-9.5 items-center justify-center gap-1.5 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#131b2e] text-xs font-semibold text-[#475569] dark:text-[#cbd5e1] hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b] cursor-pointer transition-colors"
              title="Làm mới danh sách"
            >
              <ArrowPathIcon className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Làm mới</span>
            </button>

            {canCreate && (
              <button
                type="button"
                onClick={() => {
                  setActiveFormRole(null);
                  setIsFormOpen(true);
                }}
                className="flex h-9.5 items-center justify-center gap-1.5 px-4 rounded-xl bg-[#3f76ff] text-white text-xs font-semibold shadow-xs hover:bg-[#3465e0] cursor-pointer transition-colors"
              >
                <PlusIcon className="h-4 w-4 stroke-2" />
                <span>Tạo vai trò mới</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="relative w-full sm:max-w-sm">
            <MagnifyingGlassIcon className="absolute left-3 top-2.5 h-4.5 w-4.5 text-[#94a3b8]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm vai trò theo tên, mã hoặc mô tả..."
              className="w-full h-9.5 pl-9 pr-9 rounded-xl border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#131b2e] text-xs text-[#0f172a] dark:text-[#f8fafc] placeholder-[#94a3b8] focus:outline-hidden focus:border-[#3f76ff]"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute inset-y-0 right-0 flex items-center pr-3 text-[#94a3b8] hover:text-[#475569] cursor-pointer"
              >
                <XMarkIcon className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs text-[#64748b] dark:text-[#94a3b8]">
            <span>
              Tổng số: <strong className="text-[#0f172a] dark:text-[#f8fafc]">{total}</strong> vai trò
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#131b2e] shadow-xs overflow-hidden">
          <div className="hidden lg:block overflow-x-auto">
            <table className="min-w-full divide-y divide-[#e2e8f0] dark:divide-[#1e293b] text-left text-xs">
              <thead className="bg-[#f8fafc] dark:bg-[#0c111d] text-[#64748b] dark:text-[#94a3b8]">
                <tr className="border-b border-[#e2e8f0] dark:border-[#1e293b]">
                  <th className="w-14 px-3.5 py-3.5 text-center font-bold uppercase tracking-wider">
                    STT
                  </th>
                  <th className="px-4 py-3.5 font-bold uppercase tracking-wider">
                    Tên vai trò
                  </th>
                  <th className="px-4 py-3.5 font-bold uppercase tracking-wider">
                    Mã vai trò
                  </th>
                  <th className="px-4 py-3.5 font-bold uppercase tracking-wider">
                    Mô tả
                  </th>
                  <th className="px-4 py-3.5 text-center font-bold uppercase tracking-wider">
                    Quyền hạn
                  </th>
                  <th className="w-40 px-4 py-3.5 text-center font-bold uppercase tracking-wider">
                    Thao tác
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#f1f5f9] dark:divide-[#1e293b]">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-16 text-center text-[#64748b]">
                      Đang tải danh sách vai trò...
                    </td>
                  </tr>
                ) : roles.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-16 text-center">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <ShieldCheckIcon className="h-10 w-10 text-[#cbd5e1] dark:text-[#334155]" />
                        <span className="text-sm font-medium text-[#64748b] dark:text-[#94a3b8]">
                          {debouncedSearch
                            ? 'Không tìm thấy vai trò nào phù hợp'
                            : 'Chưa có dữ liệu vai trò'}
                        </span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  roles.map((record, index) => {
                    const isSuperAdmin = record.code === 'super-admin';
                    const permCount = isSuperAdmin
                      ? 'Toàn quyền'
                      : `${(record.permission_ids || []).length} quyền`;

                    return (
                      <tr
                        key={record._id || record.id || index}
                        className="hover:bg-[#f8fafc] dark:hover:bg-[#1e293b]/40 transition-colors"
                      >
                        <td className="px-3.5 py-4 text-center text-xs font-medium text-[#64748b] dark:text-[#94a3b8]">
                          {startIndex + index + 1}
                        </td>

                        <td className="px-4 py-4 whitespace-nowrap">
                          <div className="flex items-center gap-3">
                            <div className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-lg bg-[#3f76ff]/10 text-[#3f76ff]">
                              <ShieldCheckIcon className="h-5 w-5" />
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold text-[#0f172a] dark:text-[#f8fafc]">
                                {record.name || '—'}
                              </span>
                              {isSuperAdmin && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                                  ROOT
                                </span>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-4 whitespace-nowrap">
                          <span className="font-mono text-[11px] px-2 py-0.5 rounded-md bg-[#f1f5f9] dark:bg-[#0c111d] text-[#475569] dark:text-[#94a3b8] border border-[#e2e8f0] dark:border-[#1e293b]">
                            {record.code || 'custom'}
                          </span>
                        </td>

                        <td className="px-4 py-4 text-xs text-[#475569] dark:text-[#cbd5e1] max-w-md">
                          {record.description || '—'}
                        </td>

                        <td className="px-4 py-4 text-center whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                              isSuperAdmin
                                ? 'bg-[#3f76ff]/15 text-[#3f76ff]'
                                : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                            }`}
                          >
                            {permCount}
                          </span>
                        </td>

                        <td className="px-4 py-4 text-center whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1.5">
                            {canUpdatePermission && (
                              <button
                                type="button"
                                onClick={() => setActivePermissionRole(record)}
                                className="flex h-8.5 w-8.5 items-center justify-center rounded-lg text-[#64748b] hover:bg-[#3f76ff]/10 hover:text-[#3f76ff] dark:text-[#94a3b8] transition-colors cursor-pointer"
                                title="Phân quyền chi tiết"
                              >
                                <KeyIcon className="h-4.5 w-4.5" />
                              </button>
                            )}

                            {canEdit && (
                              <button
                                type="button"
                                disabled={record.can_edit === false}
                                onClick={() => {
                                  setActiveFormRole(record);
                                  setIsFormOpen(true);
                                }}
                                className="flex h-8.5 w-8.5 items-center justify-center rounded-lg text-[#64748b] hover:bg-[#f1f5f9] hover:text-[#0f172a] disabled:opacity-35 disabled:cursor-not-allowed dark:text-[#94a3b8] dark:hover:bg-[#1e293b] dark:hover:text-white transition-colors cursor-pointer"
                                title="Chỉnh sửa vai trò"
                              >
                                <PencilSquareIcon className="h-4.5 w-4.5" />
                              </button>
                            )}

                            {canDelete && (
                              <button
                                type="button"
                                disabled={record.can_delete === false}
                                onClick={() => handleDeleteRole(record)}
                                className="flex h-8.5 w-8.5 items-center justify-center rounded-lg text-[#64748b] hover:bg-rose-50 hover:text-rose-600 disabled:opacity-35 disabled:cursor-not-allowed dark:text-[#94a3b8] dark:hover:bg-rose-950/30 dark:hover:text-rose-400 transition-colors cursor-pointer"
                                title="Xóa vai trò"
                              >
                                <TrashIcon className="h-4.5 w-4.5" />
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

          <div className="block lg:hidden divide-y divide-[#e2e8f0] dark:divide-[#1e293b]">
            {loading ? (
              <div className="py-12 text-center text-xs text-[#64748b]">
                Đang tải danh sách vai trò...
              </div>
            ) : roles.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#64748b]">
                Không có dữ liệu vai trò
              </div>
            ) : (
              roles.map((record, index) => {
                const isSuperAdmin = record.code === 'super-admin';
                return (
                  <div key={record._id || record.id || index} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#3f76ff]/10 text-[#3f76ff]">
                          <ShieldCheckIcon className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="text-sm font-bold text-[#0f172a] dark:text-[#f8fafc] flex items-center gap-2">
                            <span>{record.name}</span>
                            {isSuperAdmin && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-700">
                                ROOT
                              </span>
                            )}
                          </div>
                          <span className="font-mono text-[11px] text-[#64748b]">
                            {record.code || 'custom'}
                          </span>
                        </div>
                      </div>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                        {isSuperAdmin ? 'Toàn quyền' : `${(record.permission_ids || []).length} quyền`}
                      </span>
                    </div>

                    {record.description && (
                      <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                        {record.description}
                      </p>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#f1f5f9] dark:border-[#1e293b]">
                      {canUpdatePermission && (
                        <button
                          type="button"
                          onClick={() => setActivePermissionRole(record)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#3f76ff]/10 text-[#3f76ff] text-xs font-semibold cursor-pointer"
                        >
                          <KeyIcon className="h-3.5 w-3.5" />
                          <span>Phân quyền</span>
                        </button>
                      )}
                      {canEdit && record.can_edit !== false && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveFormRole(record);
                            setIsFormOpen(true);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] text-xs font-semibold text-[#475569] dark:text-[#cbd5e1] cursor-pointer"
                        >
                          <PencilSquareIcon className="h-3.5 w-3.5" />
                          <span>Sửa</span>
                        </button>
                      )}
                      {canDelete && record.can_delete !== false && (
                        <button
                          type="button"
                          onClick={() => handleDeleteRole(record)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-600 text-xs font-semibold cursor-pointer"
                        >
                          <TrashIcon className="h-3.5 w-3.5" />
                          <span>Xóa</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {total > 0 && (
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 py-3 border-t border-[#e2e8f0] dark:border-[#1e293b] bg-[#fbfcfd] dark:bg-[#0c111d] text-xs text-[#64748b] dark:text-[#94a3b8]">
              <div className="flex items-center gap-2">
                <span>Hiển thị</span>
                <PlaneDropdown
                  value={limit}
                  onChange={(val) => {
                    setLimit(Number(val));
                    setPage(1);
                  }}
                  variant="select"
                  showSearch={false}
                  position="top"
                  className="w-16"
                  dropdownWidth="w-24"
                  triggerClassName="h-7 px-2 py-0.5 rounded-lg"
                  options={[10, 20, 50].map((size) => ({
                    value: size,
                    label: String(size),
                  }))}
                />
                <span>
                  / tổng <strong>{total}</strong> vai trò
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-2.5 py-1 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#131b2e] disabled:opacity-40 cursor-pointer hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b]"
                >
                  Trước
                </button>
                <span className="px-2 font-semibold text-[#0f172a] dark:text-[#f8fafc]">
                  Trang {page} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="px-2.5 py-1 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#131b2e] disabled:opacity-40 cursor-pointer hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b]"
                >
                  Sau
                </button>
              </div>
            </div>
          )}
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

      <PlaneConfirmModal
        open={Boolean(deletingRole)}
        title="Xóa vai trò"
        description={
          deletingRole
            ? `Bạn có chắc chắn muốn xóa vai trò "${deletingRole.name}" không?`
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

export default function RolesPage() {
  return (
    <PermissionGuard permissions={[PERMISSION.LIST_ROLE]}>
      <RolesPageContent />
    </PermissionGuard>
  );
}

