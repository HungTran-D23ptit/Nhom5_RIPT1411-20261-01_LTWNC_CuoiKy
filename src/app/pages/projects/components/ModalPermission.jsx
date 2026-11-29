import { useState, useEffect, useMemo, Fragment } from 'react';
import {
  Dialog,
  DialogPanel,
  DialogTitle,
  Transition,
  TransitionChild,
} from '@headlessui/react';
import {
  XMarkIcon,
  KeyIcon,
  ShieldCheckIcon,
  CheckIcon,
  MagnifyingGlassIcon,
} from '@heroicons/react/24/outline';
import { getPermissions } from 'api/admin/permission.api';
import { updateRole } from 'api/admin/role.api';
import { toast } from 'sonner';

const PERMISSION_TYPES = [
  { key: 'list', label: 'Xem DS' },
  { key: 'read', label: 'Chi tiết' },
  { key: 'create', label: 'Thêm mới' },
  { key: 'update', label: 'Cập nhật' },
  { key: 'delete', label: 'Xoá' },
];

export default function ModalPermission({ open, role, onClose, onSuccess }) {
  const [permissionGroups, setPermissionGroups] = useState([]);
  const [selectedPermissionIds, setSelectedPermissionIds] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setSearch('');
      loadPermissions();
      if (role) {
        const pids = (role.permission_ids || []).map((p) =>
          typeof p === 'object' && p?._id ? String(p._id) : String(p)
        );
        setSelectedPermissionIds(pids);
      }
    }
  }, [open, role]);

  const loadPermissions = async () => {
    setLoading(true);
    try {
      const res = await getPermissions();
      const data = res?.data?.data || res?.data || [];
      setPermissionGroups(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Không thể tải danh sách quyền');
      setPermissionGroups([]);
    } finally {
      setLoading(false);
    }
  };

  const filteredGroups = useMemo(() => {
    if (!search.trim()) return permissionGroups;
    const term = search.trim().toLowerCase();
    return permissionGroups.filter(
      (g) =>
        g.name?.toLowerCase().includes(term) ||
        g.code?.toLowerCase().includes(term)
    );
  }, [permissionGroups, search]);

  const getPermissionByType = (groupPermissions, typeKey) => {
    return (groupPermissions || []).find(
      (p) => p?.permission_type_code === typeKey
    );
  };

  const handleToggleSingle = (permId, isChecked) => {
    setSelectedPermissionIds((prev) => {
      const idStr = String(permId);
      if (isChecked) {
        return prev.includes(idStr) ? prev : [...prev, idStr];
      }
      return prev.filter((id) => id !== idStr);
    });
  };

  const handleToggleGroup = (groupPermissions) => {
    const groupPermIds = (groupPermissions || [])
      .map((p) => String(p?._id || p?.id))
      .filter(Boolean);

    const allChecked =
      groupPermIds.length > 0 &&
      groupPermIds.every((id) => selectedPermissionIds.includes(id));

    setSelectedPermissionIds((prev) => {
      if (allChecked) {
        return prev.filter((id) => !groupPermIds.includes(id));
      }
      const toAdd = groupPermIds.filter((id) => !prev.includes(id));
      return [...prev, ...toAdd];
    });
  };

  const allAvailableIds = useMemo(
    () =>
      permissionGroups.flatMap((g) =>
        (g.permissions || []).map((p) => String(p?._id || p?.id)).filter(Boolean)
      ),
    [permissionGroups]
  );

  const isAllSelected =
    allAvailableIds.length > 0 &&
    allAvailableIds.every((id) => selectedPermissionIds.includes(id));

  const handleToggleAll = () => {
    if (isAllSelected) {
      setSelectedPermissionIds([]);
    } else {
      setSelectedPermissionIds(Array.from(new Set(allAvailableIds)));
    }
  };

  const handleSave = async () => {
    const roleId = role?._id || role?.id;
    if (!roleId) return;

    setSaving(true);
    try {
      await updateRole(roleId, { permission_ids: selectedPermissionIds });
      toast.success(`Đã cập nhật phân quyền cho vai trò ${role.name}`);
      onSuccess?.();
      onClose?.();
    } catch (err) {
      toast.error(
        err?.response?.data?.message || 'Cập nhật phân quyền thất bại'
      );
    } finally {
      setSaving(false);
    }
  };

  const isSuperAdmin = role?.code === 'super-admin';

  return (
    <Transition appear show={Boolean(open)} as={Fragment}>
      <Dialog as="div" className="relative z-50 select-none" onClose={saving ? () => {} : onClose}>
        <TransitionChild
          as={Fragment}
          enter="ease-out duration-200"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-150"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs transition-opacity" />
        </TransitionChild>

        <div className="fixed inset-0 z-10 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-3 sm:p-4">
            <TransitionChild
              as={Fragment}
              enter="ease-out duration-200"
              enterFrom="opacity-0 scale-95"
              enterTo="opacity-100 scale-100"
              leave="ease-in duration-150"
              leaveFrom="opacity-100 scale-100"
              leaveTo="opacity-0 scale-95"
            >
              <DialogPanel className="relative w-full max-w-4xl transform rounded-2xl bg-white dark:bg-[#0c111d] border border-[#e2e8f0] dark:border-[#1e293b] p-5 sm:p-7 text-left shadow-2xl transition-all max-h-[92vh] flex flex-col">
                <div className="flex items-center justify-between pb-4 border-b border-[#e2e8f0] dark:border-[#1e293b] shrink-0">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#3f76ff]/10 text-[#3f76ff] shrink-0">
                      <KeyIcon className="h-5 w-5 stroke-[2.2]" />
                    </div>
                    <div>
                      <DialogTitle className="text-base sm:text-lg font-bold text-[#0f172a] dark:text-[#f8fafc] flex flex-wrap items-center gap-2">
                        <span>Phân quyền vai trò</span>
                        {role?.name && (
                          <span className="text-[#3f76ff]">— {role.name}</span>
                        )}
                        {role?.code && (
                          <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-[#f1f5f9] dark:bg-[#1e293b] text-[#64748b] dark:text-[#94a3b8]">
                            {role.code}
                          </span>
                        )}
                      </DialogTitle>
                      <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-0.5">
                        {role?.description ||
                          'Thiết lập các quyền hạn chi tiết cho nhóm vai trò này'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={onClose}
                    disabled={saving}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-[#64748b] hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b] cursor-pointer transition-colors"
                  >
                    <XMarkIcon className="h-5 w-5" />
                  </button>
                </div>

                {isSuperAdmin ? (
                  <div className="my-8 p-6 text-center rounded-xl bg-[#3f76ff]/10 border border-[#3f76ff]/20">
                    <ShieldCheckIcon className="h-10 w-10 text-[#3f76ff] mx-auto mb-2" />
                    <p className="text-sm font-bold text-[#3f76ff]">
                      Vai trò Super Admin sở hữu toàn quyền tuyệt đối trong hệ thống Groupwork
                    </p>
                    <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-1">
                      Mọi phân hệ và hành động đều được tự động cấp phép, không cần cấu hình thủ công.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 my-4 shrink-0">
                      <div className="relative flex-1 max-w-sm">
                        <MagnifyingGlassIcon className="absolute left-3 top-2.5 h-4 w-4 text-[#94a3b8]" />
                        <input
                          type="text"
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          placeholder="Tìm kiếm nhóm chức năng / module..."
                          className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#131b2e] text-xs text-[#0f172a] dark:text-[#f8fafc] focus:outline-hidden focus:border-[#3f76ff]"
                        />
                      </div>

                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={handleToggleAll}
                          className="px-3 py-1.5 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] hover:bg-[#f8fafc] dark:hover:bg-[#131b2e] cursor-pointer transition-colors"
                        >
                          {isAllSelected ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
                        </button>
                        <span className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                          Đã chọn:{' '}
                          <strong className="text-[#3f76ff]">
                            {selectedPermissionIds.length}
                          </strong>
                          /{allAvailableIds.length} quyền
                        </span>
                      </div>
                    </div>

                    <div className="rounded-xl border border-[#e2e8f0] dark:border-[#1e293b] overflow-hidden flex-1 flex flex-col">
                      <div className="overflow-auto max-h-[55vh]">
                        <table className="min-w-full divide-y divide-[#e2e8f0] dark:divide-[#1e293b] text-left text-xs">
                          <thead className="sticky top-0 z-10 bg-[#f8fafc] dark:bg-[#131b2e] text-[#475569] dark:text-[#cbd5e1] shadow-2xs">
                            <tr className="border-b border-[#e2e8f0] dark:border-[#1e293b]">
                              <th className="px-4 py-3.5 text-xs font-bold uppercase tracking-wider whitespace-nowrap min-w-[230px]">
                                Nhóm chức năng / Module
                              </th>
                              {PERMISSION_TYPES.map((pt) => (
                                <th
                                  key={pt.key}
                                  className="w-24 px-3 py-3.5 text-center text-xs font-bold uppercase tracking-wider whitespace-nowrap"
                                >
                                  {pt.label}
                                </th>
                              ))}
                            </tr>
                          </thead>

                          <tbody className="divide-y divide-[#f1f5f9] dark:divide-[#1e293b]">
                            {loading ? (
                              <tr>
                                <td colSpan={6} className="py-16 text-center text-xs text-[#64748b]">
                                  Đang tải danh mục quyền...
                                </td>
                              </tr>
                            ) : filteredGroups.length === 0 ? (
                              <tr>
                                <td colSpan={6} className="py-12 text-center text-xs text-[#64748b]">
                                  Không tìm thấy nhóm chức năng nào
                                </td>
                              </tr>
                            ) : (
                              filteredGroups.map((group) => {
                                const groupPerms = group.permissions || [];
                                const validPermIds = groupPerms
                                  .map((p) => String(p?._id || p?.id))
                                  .filter(Boolean);
                                const allGroupChecked =
                                  validPermIds.length > 0 &&
                                  validPermIds.every((id) =>
                                    selectedPermissionIds.includes(id)
                                  );

                                return (
                                  <tr
                                    key={group._id || group.code}
                                    className="hover:bg-[#f8fafc] dark:hover:bg-[#131b2e]/60 transition-colors"
                                  >
                                    <td className="px-4 py-3.5">
                                      <div className="flex items-center justify-between gap-3">
                                        <div>
                                          <div className="font-semibold text-[#0f172a] dark:text-[#f8fafc] text-xs sm:text-sm">
                                            {group.name || group.code}
                                          </div>
                                          <div className="text-[11px] text-[#94a3b8] font-mono mt-0.5">
                                            {group.code}
                                          </div>
                                        </div>
                                        {validPermIds.length > 1 && (
                                          <button
                                            type="button"
                                            onClick={() => handleToggleGroup(groupPerms)}
                                            className="text-xs font-semibold text-[#3f76ff] hover:underline shrink-0 cursor-pointer"
                                          >
                                            {allGroupChecked ? 'Bỏ chọn' : 'Chọn tất cả'}
                                          </button>
                                        )}
                                      </div>
                                    </td>

                                    {PERMISSION_TYPES.map((pt) => {
                                      const perm = getPermissionByType(groupPerms, pt.key);
                                      if (!perm) {
                                        return (
                                          <td
                                            key={pt.key}
                                            className="px-3 py-3.5 text-center text-[#cbd5e1] dark:text-[#334155] text-sm"
                                          >
                                            —
                                          </td>
                                        );
                                      }

                                      const permId = String(perm._id || perm.id);
                                      const isChecked = selectedPermissionIds.includes(permId);

                                      return (
                                        <td
                                          key={pt.key}
                                          className="px-3 py-3.5 text-center whitespace-nowrap"
                                        >
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleToggleSingle(permId, !isChecked)
                                            }
                                            className="inline-flex items-center justify-center cursor-pointer p-1 rounded-md hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b] transition-colors"
                                            title={perm.description || `${pt.label} - ${group.name}`}
                                          >
                                            <div
                                              className={`flex h-4.5 w-4.5 items-center justify-center rounded-md border transition-all ${
                                                isChecked
                                                  ? 'border-[#3f76ff] bg-[#3f76ff] text-white shadow-2xs'
                                                  : 'border-[#cbd5e1] bg-white dark:border-[#334155] dark:bg-[#131b2e]'
                                              }`}
                                            >
                                              {isChecked && (
                                                <CheckIcon className="h-3.5 w-3.5 stroke-[2.5]" />
                                              )}
                                            </div>
                                          </button>
                                        </td>
                                      );
                                    })}
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </>
                )}

                <div className="mt-5 pt-4 border-t border-[#e2e8f0] dark:border-[#1e293b] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={onClose}
                    disabled={saving}
                    className="h-9.5 px-5 rounded-xl border border-[#e2e8f0] dark:border-[#1e293b] text-xs font-semibold text-[#64748b] hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b] cursor-pointer transition-colors"
                  >
                    {isSuperAdmin ? 'Đóng' : 'Hủy bỏ'}
                  </button>
                  {!isSuperAdmin && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleSave}
                      className="h-9.5 px-6 rounded-xl bg-[#3f76ff] text-white text-xs font-semibold shadow-xs hover:bg-[#3465e0] disabled:opacity-50 cursor-pointer transition-colors flex items-center justify-center gap-2"
                    >
                      <ShieldCheckIcon className="h-4 w-4 stroke-2" />
                      <span>{saving ? 'Đang lưu...' : 'Lưu phân quyền'}</span>
                    </button>
                  )}
                </div>
              </DialogPanel>
            </TransitionChild>
          </div>
        </div>
      </Dialog>
    </Transition>
  );
}
