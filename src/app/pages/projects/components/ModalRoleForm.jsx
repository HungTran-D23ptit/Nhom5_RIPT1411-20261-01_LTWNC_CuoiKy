import { useState, useEffect, Fragment } from 'react';
import {
  Dialog,
  DialogPanel,
  DialogTitle,
  Transition,
  TransitionChild,
} from '@headlessui/react';
import { XMarkIcon, CheckIcon } from '@heroicons/react/24/outline';
import { createRole, updateRole } from 'api/admin/role.api';
import { toast } from 'sonner';

export default function ModalRoleForm({ open, role, onClose, onSuccess }) {
  const isEditing = Boolean(role && (role._id || role.id));
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [canEdit, setCanEdit] = useState(true);
  const [canDelete, setCanDelete] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      if (role) {
        setName(role.name || '');
        setCode(role.code || '');
        setDescription(role.description || '');
        setCanEdit(role.can_edit !== undefined ? role.can_edit : true);
        setCanDelete(role.can_delete !== undefined ? role.can_delete : true);
      } else {
        setName('');
        setCode('');
        setDescription('');
        setCanEdit(true);
        setCanDelete(true);
      }
    }
  }, [open, role]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Vui lòng nhập tên vai trò');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        code: code.trim() || undefined,
        description: description.trim(),
        can_edit: canEdit,
        can_delete: canDelete,
      };

      if (isEditing) {
        const id = role._id || role.id;
        await updateRole(id, payload);
        toast.success(`Đã cập nhật vai trò ${name}`);
      } else {
        await createRole(payload);
        toast.success(`Đã tạo vai trò mới ${name}`);
      }
      onSuccess?.();
      onClose?.();
    } catch (err) {
      toast.error(
        err?.response?.data?.message || 'Thao tác lưu vai trò thất bại'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Transition appear show={Boolean(open)} as={Fragment}>
      <Dialog as="div" className="relative z-50 select-none" onClose={onClose}>
        <TransitionChild
          as={Fragment}
          enter="ease-out duration-200"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-150"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs" />
        </TransitionChild>

        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4">
            <TransitionChild
              as={Fragment}
              enter="ease-out duration-200"
              enterFrom="opacity-0 scale-95"
              enterTo="opacity-100 scale-100"
              leave="ease-in duration-150"
              leaveFrom="opacity-100 scale-100"
              leaveTo="opacity-0 scale-95"
            >
              <DialogPanel className="w-full max-w-lg transform overflow-hidden rounded-2xl bg-white dark:bg-[#0c111d] border border-[#e2e8f0] dark:border-[#1e293b] p-6 shadow-2xl transition-all">
                <div className="flex items-center justify-between pb-4 border-b border-[#e2e8f0] dark:border-[#1e293b]">
                  <DialogTitle className="text-base font-bold text-[#0f172a] dark:text-[#f8fafc]">
                    {isEditing ? 'Chỉnh sửa vai trò' : 'Tạo mới vai trò'}
                  </DialogTitle>
                  <button
                    onClick={onClose}
                    className="p-1.5 rounded-lg text-[#64748b] hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b] cursor-pointer transition-colors"
                  >
                    <XMarkIcon className="h-5 w-5" />
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="mt-4 space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] mb-1">
                      Tên vai trò <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ví dụ: Trưởng nhóm kỹ thuật, Tester..."
                      className="w-full px-3 py-2 rounded-xl border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#131b2e] text-xs text-[#0f172a] dark:text-[#f8fafc] focus:outline-hidden focus:border-[#3f76ff]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] mb-1">
                      Mã vai trò (Code)
                    </label>
                    <input
                      type="text"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      placeholder="Ví dụ: tech-lead, tester..."
                      className="w-full px-3 py-2 rounded-xl border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#131b2e] text-xs text-[#0f172a] dark:text-[#f8fafc] focus:outline-hidden focus:border-[#3f76ff] font-mono"
                    />
                    <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8] mt-1">
                      Mã dùng để phân quyền tự động, nên viết thường không dấu cách
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] mb-1">
                      Mô tả vai trò
                    </label>
                    <textarea
                      rows={3}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Mô tả phạm vi quyền hạn và trách nhiệm của vai trò..."
                      className="w-full px-3 py-2 rounded-xl border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#131b2e] text-xs text-[#0f172a] dark:text-[#f8fafc] focus:outline-hidden focus:border-[#3f76ff]"
                    />
                  </div>

                  <div className="flex items-center gap-6 pt-2">
                    <label className="flex items-center gap-2 text-xs text-[#0f172a] dark:text-[#f8fafc] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={canEdit}
                        onChange={(e) => setCanEdit(e.target.checked)}
                        className="h-4 w-4 rounded border-[#cbd5e1] text-[#3f76ff] focus:ring-[#3f76ff] cursor-pointer"
                      />
                      <span>Cho phép sửa</span>
                    </label>

                    <label className="flex items-center gap-2 text-xs text-[#0f172a] dark:text-[#f8fafc] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={canDelete}
                        onChange={(e) => setCanDelete(e.target.checked)}
                        className="h-4 w-4 rounded border-[#cbd5e1] text-[#3f76ff] focus:ring-[#3f76ff] cursor-pointer"
                      />
                      <span>Cho phép xoá</span>
                    </label>
                  </div>

                  <div className="pt-4 border-t border-[#e2e8f0] dark:border-[#1e293b] flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-4 py-2 rounded-xl border border-[#e2e8f0] dark:border-[#1e293b] text-xs font-semibold text-[#64748b] hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b] cursor-pointer transition-colors"
                    >
                      Hủy
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-4 py-2 rounded-xl bg-[#3f76ff] text-white text-xs font-semibold shadow-xs hover:bg-[#3465e0] disabled:opacity-50 cursor-pointer transition-colors flex items-center gap-1.5"
                    >
                      <CheckIcon className="h-4 w-4 stroke-2" />
                      <span>{saving ? 'Đang lưu...' : isEditing ? 'Cập nhật' : 'Tạo mới'}</span>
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
