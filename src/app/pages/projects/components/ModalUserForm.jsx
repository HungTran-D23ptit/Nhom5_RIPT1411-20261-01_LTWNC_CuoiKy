import { useState, useEffect, Fragment } from 'react';
import {
  Dialog,
  DialogPanel,
  DialogTitle,
  Transition,
  TransitionChild,
} from '@headlessui/react';
import {
  XMarkIcon,
  UserPlusIcon,
  PencilSquareIcon,
  CheckIcon,
  ShieldCheckIcon,
} from '@heroicons/react/24/outline';
import { createUser, updateUser } from 'api/admin/user.api';
import { toast } from 'sonner';
import { PlaneDropdown } from './PlaneDropdown';

const normalizeRoleIds = (roleIds) => {
  if (!Array.isArray(roleIds)) return [];
  return roleIds.map((r) => (typeof r === 'object' ? String(r?._id ?? r?.id) : String(r)));
};

export default function ModalUserForm({
  open,
  record,
  roleOptions = [],
  onClose,
  onSuccess,
}) {
  const isEditing = Boolean(record && (record.id || record._id));
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [systemRole, setSystemRole] = useState('USER');
  const [roleIds, setRoleIds] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (isEditing && record) {
      const fullName =
        record.name ||
        [record.firstName, record.lastName].filter(Boolean).join(' ').trim();
      setName(fullName || '');
      setEmail(record.email || '');
      setPassword('');
      setPhoneNumber(record.phoneNumber || '');
      setSystemRole(record.role || 'USER');
      setRoleIds(normalizeRoleIds(record.role_ids));
    } else {
      setName('');
      setEmail('');
      setPassword('');
      setPhoneNumber('');
      setSystemRole('USER');
      setRoleIds([]);
    }
  }, [open, isEditing, record]);

  const handleToggleRole = (roleId) => {
    setRoleIds((prev) =>
      prev.includes(roleId)
        ? prev.filter((id) => id !== roleId)
        : [...prev, roleId]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Vui lòng nhập họ và tên');
      return;
    }
    if (!email.trim()) {
      toast.error('Vui lòng nhập địa chỉ email');
      return;
    }
    if (!isEditing && password.trim().length < 6) {
      toast.error('Mật khẩu phải có ít nhất 6 ký tự');
      return;
    }
    if (isEditing && password.trim() && password.trim().length < 6) {
      toast.error('Mật khẩu mới phải có ít nhất 6 ký tự');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        email: email.trim(),
        phoneNumber: phoneNumber.trim() || undefined,
        role: systemRole,
        role_ids: roleIds,
      };
      if (password.trim()) {
        payload.password = password.trim();
      }

      if (isEditing) {
        const userId = record.id || record._id;
        await updateUser(userId, payload);
        toast.success(`Đã cập nhật tài khoản và phân quyền cho ${name.trim()}`);
      } else {
        await createUser(payload);
        toast.success(`Đã tạo tài khoản ${name.trim()}`);
      }
      onSuccess?.();
      onClose?.();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Lưu thông tin người dùng thất bại');
    } finally {
      setSaving(false);
    }
  };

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
              <DialogPanel className="w-full max-w-xl transform overflow-hidden rounded-2xl bg-white dark:bg-[#0c111d] border border-[#e2e8f0] dark:border-[#1e293b] p-5 sm:p-6 shadow-2xl transition-all">
                <div className="flex items-center justify-between pb-4 border-b border-[#e2e8f0] dark:border-[#1e293b]">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#3f76ff]/10 text-[#3f76ff]">
                      {isEditing ? (
                        <PencilSquareIcon className="h-5 w-5 stroke-[2]" />
                      ) : (
                        <UserPlusIcon className="h-5 w-5 stroke-[2]" />
                      )}
                    </div>
                    <div>
                      <DialogTitle className="text-base font-bold text-[#0f172a] dark:text-[#f8fafc]">
                        {isEditing ? 'Chỉnh sửa người dùng & Gán vai trò' : 'Thêm người dùng mới'}
                      </DialogTitle>
                      <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                        Thiết lập thông tin tài khoản và phân công vai trò RBAC
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    disabled={saving}
                    className="p-1.5 rounded-lg text-[#64748b] hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b] cursor-pointer transition-colors"
                  >
                    <XMarkIcon className="h-5 w-5" />
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="mt-4 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] mb-1">
                        Họ và tên <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="VD: Nguyễn Văn A"
                        className="w-full px-3 py-2 rounded-xl border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#131b2e] text-xs text-[#0f172a] dark:text-[#f8fafc] focus:outline-hidden focus:border-[#3f76ff]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] mb-1">
                        Email <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="VD: user@ptit.edu.vn"
                        className="w-full px-3 py-2 rounded-xl border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#131b2e] text-xs text-[#0f172a] dark:text-[#f8fafc] focus:outline-hidden focus:border-[#3f76ff]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] mb-1">
                        {isEditing ? 'Mật khẩu mới (để trống nếu giữ nguyên)' : 'Mật khẩu'}{' '}
                        {!isEditing && <span className="text-rose-500">*</span>}
                      </label>
                      <input
                        type="password"
                        required={!isEditing}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={isEditing ? 'Nhập nếu muốn đổi mật khẩu' : 'Tối thiểu 6 ký tự'}
                        className="w-full px-3 py-2 rounded-xl border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#131b2e] text-xs text-[#0f172a] dark:text-[#f8fafc] focus:outline-hidden focus:border-[#3f76ff]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] mb-1">
                        Số điện thoại
                      </label>
                      <input
                        type="text"
                        value={phoneNumber}
                        onChange={(e) => setPhoneNumber(e.target.value)}
                        placeholder="VD: 0912345678"
                        className="w-full px-3 py-2 rounded-xl border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#131b2e] text-xs text-[#0f172a] dark:text-[#f8fafc] focus:outline-hidden focus:border-[#3f76ff]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] mb-1">
                      Nhóm tài khoản hệ thống
                    </label>
                    <PlaneDropdown
                      value={systemRole}
                      onChange={setSystemRole}
                      variant="select"
                      showSearch={false}
                      dropdownWidth="w-full"
                      options={[
                        {
                          value: 'USER',
                          label: 'USER (Phân quyền theo vai trò RBAC bên dưới)',
                          badge: 'USER',
                        },
                        {
                          value: 'ADMIN',
                          label: 'ADMIN (Toàn quyền quản trị hệ thống)',
                          badge: 'ADMIN',
                        },
                      ]}
                    />
                  </div>

                  {roleOptions.length > 0 && (
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] flex items-center gap-1.5">
                          <ShieldCheckIcon className="h-4 w-4 text-[#3f76ff]" />
                          <span>Vai trò / Phân quyền RBAC</span>
                        </label>
                        <span className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                          Đã chọn: <strong className="text-[#3f76ff]">{roleIds.length}</strong> vai trò
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto p-2.5 rounded-xl border border-[#e2e8f0] dark:border-[#1e293b] bg-[#f8fafc] dark:bg-[#131b2e]/50">
                        {roleOptions.map((role) => {
                          const rid = String(role._id || role.id);
                          const isChecked = roleIds.includes(rid);
                          return (
                            <div
                              key={rid}
                              onClick={() => handleToggleRole(rid)}
                              className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border text-xs font-medium cursor-pointer transition-colors select-none ${
                                isChecked
                                  ? 'border-[#3f76ff] bg-[#3f76ff]/10 text-[#1d4ed8] dark:border-[#3f76ff] dark:bg-[#3f76ff]/20 dark:text-[#93c5fd]'
                                  : 'border-[#e2e8f0] bg-white text-[#334155] hover:bg-[#f1f5f9] dark:border-[#1e293b] dark:bg-[#0c111d] dark:text-[#cbd5e1] dark:hover:bg-[#1e293b]'
                              }`}
                            >
                              <div
                                className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border transition-all ${
                                  isChecked
                                    ? 'border-[#3f76ff] bg-[#3f76ff] text-white shadow-2xs'
                                    : 'border-[#cbd5e1] bg-white dark:border-[#334155] dark:bg-[#131b2e]'
                                }`}
                              >
                                {isChecked && <CheckIcon className="h-3.5 w-3.5 stroke-[2.5]" />}
                              </div>
                              <div className="min-w-0">
                                <div className="font-semibold truncate">{role.name}</div>
                                {role.code && (
                                  <div className="text-[10px] font-mono opacity-75 truncate">
                                    {role.code}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="pt-4 border-t border-[#e2e8f0] dark:border-[#1e293b] flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={onClose}
                      disabled={saving}
                      className="px-4 py-2 rounded-xl border border-[#e2e8f0] dark:border-[#1e293b] text-xs font-semibold text-[#64748b] hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b] cursor-pointer transition-colors"
                    >
                      Hủy bỏ
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-5 py-2 rounded-xl bg-[#3f76ff] text-white text-xs font-semibold shadow-xs hover:bg-[#3465e0] disabled:opacity-50 cursor-pointer transition-colors flex items-center gap-1.5"
                    >
                      <CheckIcon className="h-4 w-4 stroke-2" />
                      <span>
                        {saving ? 'Đang lưu...' : isEditing ? 'Lưu thay đổi' : 'Tạo người dùng'}
                      </span>
                    </button>
                  </div>
                </form>
              </DialogPanel>
            </TransitionChild>
          </div>
        </div>
      </Dialog>
    </Transition>
  );
}

