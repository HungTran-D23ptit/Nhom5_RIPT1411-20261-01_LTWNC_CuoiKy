import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  UsersIcon,
  PlusIcon,
  PencilSquareIcon,
  TrashIcon,
  MagnifyingGlassIcon,
  XMarkIcon,
  ArrowPathIcon,
  ShieldCheckIcon,
} from '@heroicons/react/24/outline';
import { getUsers, deleteUser } from 'api/admin/user.api';
import { getRoles } from 'api/admin/role.api';
import { useAuthContext } from 'app/contexts/auth/context';
import { hasPermission } from 'utils/helper';
import { PERMISSION } from 'utils/constains';
import PlaneAvatar from './components/PlaneAvatar';
import ModalUserForm from './components/ModalUserForm';
import { PlaneDropdown } from './components/PlaneDropdown';
import PermissionGuard from 'middleware/PermissionGuard';
import { toast } from 'sonner';

function UsersPageContent() {
  const { user: currentUser } = useAuthContext();
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);

  const [editingUser, setEditingUser] = useState(null);
  const [isFormOpen, setIsFormOpen] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const loadRoles = useCallback(async () => {
    try {
      const res = await getRoles({ page: 1, limit: 100 });
      const payload = res?.data?.data || res?.data || {};
      const list = Array.isArray(payload?.roles)
        ? payload.roles
        : Array.isArray(payload)
          ? payload
          : [];
      setRoles(list);
    } catch {
      setRoles([]);
    }
  }, []);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getUsers({
        page,
        limit,
        search: debouncedSearch || undefined,
        role: roleFilter || undefined,
      });
      const payload = res?.data?.data || res?.data || {};
      const items = Array.isArray(payload?.items)
        ? payload.items
        : Array.isArray(payload?.data)
          ? payload.data
          : Array.isArray(payload)
            ? payload
            : [];
      const totalCount =
        payload?.meta?.total ??
        payload?.total ??
        res?.data?.meta?.total ??
        items.length;

      setUsers(items);
      setTotal(Number(totalCount) || items.length);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Không thể tải danh sách người dùng');
      setUsers([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [page, limit, debouncedSearch, roleFilter]);

  useEffect(() => {
    loadRoles();
  }, [loadRoles]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const roleMap = useMemo(() => {
    const map = {};
    roles.forEach((r) => {
      map[String(r._id || r.id)] = r;
    });
    return map;
  }, [roles]);

  const handleDelete = async (record) => {
    const uid = record.id || record._id;
    if (uid === (currentUser?.id || currentUser?._id)) {
      toast.error('Không thể tự xóa tài khoản đang đăng nhập');
      return;
    }

    const displayName =
      record.name ||
      [record.firstName, record.lastName].filter(Boolean).join(' ').trim() ||
      record.email;

    if (!window.confirm(`Bạn có chắc chắn muốn xóa người dùng "${displayName}" không?`)) {
      return;
    }

    try {
      await deleteUser(uid);
      toast.success(`Đã xóa người dùng ${displayName}`);
      loadUsers();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Xóa người dùng thất bại');
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / limit));
  const startIndex = (page - 1) * limit;

  const canCreate = hasPermission(currentUser, [PERMISSION.CREATE_USER]);
  const canEdit = hasPermission(currentUser, [PERMISSION.UPDATE_USER]);
  const canDelete = hasPermission(currentUser, [PERMISSION.DELETE_USER]);

  const renderUserRoleBadges = (record) => {
    const assignedIds = Array.isArray(record.role_ids) ? record.role_ids : [];
    const assignedRoles = assignedIds
      .map((rid) => roleMap[String(rid)])
      .filter(Boolean);

    if (assignedRoles.length > 0) {
      return (
        <div className="flex flex-wrap gap-1">
          {assignedRoles.map((r) => (
            <span
              key={r._id || r.id}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                r.code === 'super-admin'
                  ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                  : r.code === 'admin'
                    ? 'bg-purple-50 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300'
                    : 'bg-[#3f76ff]/10 text-[#3f76ff]'
              }`}
            >
              <ShieldCheckIcon className="h-3 w-3" />
              <span>{r.name}</span>
            </span>
          ))}
        </div>
      );
    }

    if (record.role === 'ADMIN') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
          <ShieldCheckIcon className="h-3 w-3" />
          <span>Super Admin</span>
        </span>
      );
    }

    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#f1f5f9] text-[#64748b] dark:bg-[#1e293b] dark:text-[#94a3b8]">
        Thành viên (Mặc định)
      </span>
    );
  };

  return (
    <div className="h-full w-full overflow-y-auto bg-[#f8fafc] dark:bg-[#0c111d] p-4 sm:p-6 select-none">
      <div className="max-w-6xl mx-auto space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#3f76ff]/10 text-[#3f76ff] shrink-0">
              <UsersIcon className="h-6 w-6 stroke-[1.9]" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#0f172a] dark:text-[#f8fafc]">
                Quản lý người dùng & Gán vai trò
              </h1>
              <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                Quản lý tài khoản trong hệ thống và gán vai trò phân quyền RBAC cho từng thành viên
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                loadRoles();
                loadUsers();
              }}
              className="flex h-9.5 items-center justify-center gap-1.5 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#131b2e] text-xs font-semibold text-[#475569] dark:text-[#cbd5e1] hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b] cursor-pointer transition-colors"
            >
              <ArrowPathIcon className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Làm mới</span>
            </button>

            {canCreate && (
              <button
                type="button"
                onClick={() => {
                  setEditingUser(null);
                  setIsFormOpen(true);
                }}
                className="flex h-9.5 items-center justify-center gap-1.5 px-4 rounded-xl bg-[#3f76ff] text-white text-xs font-semibold shadow-xs hover:bg-[#3465e0] cursor-pointer transition-colors"
              >
                <PlusIcon className="h-4 w-4 stroke-2" />
                <span>Thêm người dùng</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
            <div className="relative w-full sm:max-w-sm">
              <MagnifyingGlassIcon className="absolute left-3 top-2.5 h-4.5 w-4.5 text-[#94a3b8]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm theo tên hoặc email..."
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

            <PlaneDropdown
              value={roleFilter}
              onChange={(val) => {
                setRoleFilter(val);
                setPage(1);
              }}
              variant="select"
              showSearch={false}
              className="w-full sm:w-52"
              dropdownWidth="w-56"
              triggerClassName="h-9.5 py-1.5 rounded-xl"
              options={[
                { value: '', label: 'Tất cả loại tài khoản' },
                { value: 'ADMIN', label: 'Quản trị viên (ADMIN)', badge: 'ADMIN' },
                { value: 'USER', label: 'Người dùng (USER)', badge: 'USER' },
              ]}
            />
          </div>

          <div className="text-xs text-[#64748b] dark:text-[#94a3b8]">
            Tổng số: <strong className="text-[#0f172a] dark:text-[#f8fafc]">{total}</strong> tài khoản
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
                    Người dùng
                  </th>
                  <th className="px-4 py-3.5 font-bold uppercase tracking-wider">
                    Email
                  </th>
                  <th className="px-4 py-3.5 font-bold uppercase tracking-wider">
                    Vai trò RBAC
                  </th>
                  <th className="w-28 px-4 py-3.5 text-center font-bold uppercase tracking-wider">
                    Nhóm TK
                  </th>
                  <th className="w-28 px-4 py-3.5 text-center font-bold uppercase tracking-wider">
                    Thao tác
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#f1f5f9] dark:divide-[#1e293b]">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-16 text-center text-[#64748b]">
                      Đang tải danh sách người dùng...
                    </td>
                  </tr>
                ) : users.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-16 text-center text-[#64748b]">
                      {debouncedSearch
                        ? 'Không tìm thấy người dùng nào phù hợp'
                        : 'Chưa có dữ liệu người dùng'}
                    </td>
                  </tr>
                ) : (
                  users.map((record, index) => {
                    const uid = record.id || record._id;
                    const displayName =
                      record.name ||
                      [record.firstName, record.lastName].filter(Boolean).join(' ').trim() ||
                      record.email?.split('@')[0] ||
                      'User';
                    const isSelf = uid === (currentUser?.id || currentUser?._id);

                    return (
                      <tr
                        key={uid || index}
                        className="hover:bg-[#f8fafc] dark:hover:bg-[#1e293b]/40 transition-colors"
                      >
                        <td className="px-3.5 py-4 text-center font-medium text-[#64748b]">
                          {startIndex + index + 1}
                        </td>

                        <td className="px-4 py-4 whitespace-nowrap">
                          <div className="flex items-center gap-3">
                            <PlaneAvatar
                              name={displayName}
                              avatar={record.avatar}
                              size="h-8.5 w-8.5"
                              textSize="text-xs"
                            />
                            <div>
                              <div className="text-sm font-semibold text-[#0f172a] dark:text-[#f8fafc] flex items-center gap-1.5">
                                <span>{displayName}</span>
                                {isSelf && (
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                                    Bạn
                                  </span>
                                )}
                              </div>
                              {record.phoneNumber && (
                                <div className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                                  {record.phoneNumber}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-4 text-xs text-[#475569] dark:text-[#cbd5e1] whitespace-nowrap">
                          {record.email}
                        </td>

                        <td className="px-4 py-4">
                          {renderUserRoleBadges(record)}
                        </td>

                        <td className="px-4 py-4 text-center whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md font-mono text-[11px] font-bold ${
                              record.role === 'ADMIN'
                                ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                                : 'bg-[#f1f5f9] text-[#475569] dark:bg-[#0c111d] dark:text-[#94a3b8]'
                            }`}
                          >
                            {record.role || 'USER'}
                          </span>
                        </td>

                        <td className="px-4 py-4 text-center whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1.5">
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingUser(record);
                                  setIsFormOpen(true);
                                }}
                                className="flex h-8.5 w-8.5 items-center justify-center rounded-lg text-[#64748b] hover:bg-[#3f76ff]/10 hover:text-[#3f76ff] dark:text-[#94a3b8] transition-colors cursor-pointer"
                                title="Chỉnh sửa & Gán vai trò"
                              >
                                <PencilSquareIcon className="h-4.5 w-4.5" />
                              </button>
                            )}

                            {canDelete && (
                              <button
                                type="button"
                                disabled={isSelf}
                                onClick={() => handleDelete(record)}
                                className="flex h-8.5 w-8.5 items-center justify-center rounded-lg text-[#64748b] hover:bg-rose-50 hover:text-rose-600 disabled:opacity-35 disabled:cursor-not-allowed dark:text-[#94a3b8] dark:hover:bg-rose-950/30 dark:hover:text-rose-400 transition-colors cursor-pointer"
                                title="Xóa người dùng"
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
                Đang tải danh sách người dùng...
              </div>
            ) : users.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#64748b]">
                Không có dữ liệu người dùng
              </div>
            ) : (
              users.map((record, index) => {
                const uid = record.id || record._id;
                const displayName =
                  record.name ||
                  [record.firstName, record.lastName].filter(Boolean).join(' ').trim() ||
                  record.email;
                const isSelf = uid === (currentUser?.id || currentUser?._id);

                return (
                  <div key={uid || index} className="p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <PlaneAvatar
                          name={displayName}
                          avatar={record.avatar}
                          size="h-9 w-9"
                          textSize="text-xs"
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[#0f172a] dark:text-[#f8fafc] truncate">
                            {displayName}
                          </div>
                          <div className="text-xs text-[#64748b] truncate">
                            {record.email}
                          </div>
                        </div>
                      </div>
                      <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-[#f1f5f9] dark:bg-[#0c111d] text-[#475569] dark:text-[#94a3b8]">
                        {record.role || 'USER'}
                      </span>
                    </div>

                    <div>{renderUserRoleBadges(record)}</div>

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#f1f5f9] dark:border-[#1e293b]">
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingUser(record);
                            setIsFormOpen(true);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#3f76ff]/10 text-[#3f76ff] text-xs font-semibold cursor-pointer"
                        >
                          <PencilSquareIcon className="h-3.5 w-3.5" />
                          <span>Sửa & Gán quyền</span>
                        </button>
                      )}
                      {canDelete && !isSelf && (
                        <button
                          type="button"
                          onClick={() => handleDelete(record)}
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
                  / tổng <strong>{total}</strong> tài khoản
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

      <ModalUserForm
        open={isFormOpen}
        record={editingUser}
        roleOptions={roles}
        onClose={() => setIsFormOpen(false)}
        onSuccess={loadUsers}
      />
    </div>
  );
}

export default function UsersPage() {
  return (
    <PermissionGuard permissions={[PERMISSION.LIST_USER]}>
      <UsersPageContent />
    </PermissionGuard>
  );
}

