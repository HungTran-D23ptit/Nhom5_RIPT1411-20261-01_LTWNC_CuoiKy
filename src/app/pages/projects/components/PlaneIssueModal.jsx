import { useState, useEffect } from 'react';
import { taskCalendarDay } from 'src/features/kanban/constants';
import { useProject } from '../context/ProjectContext';
import { PlaneDropdown } from './PlaneDropdown';
import { PlanePriorityIcon } from './PlanePriorityIcon';
import { PlaneStatusIcon } from './PlaneStatusIcon';
import { PlaneLogo } from './PlaneLogo';
import PlaneAvatar from './PlaneAvatar';

export function PlaneIssueModal({ onCloseLink } = {}) {
  const {
    activeProjectId,
    columns,
    members,
    labels: projectLabels,
    currentUser,
    activeModalIssue,
    setActiveModalIssue,
    isCreateModalOpen,
    setIsCreateModalOpen,
    createDefaultColumnId,
    createIssue,
    updateIssue,
    deleteIssue,
    toggleSubtask,
    addSubtask,
    addComment,
    canWriteTasks,
    canCreateTasks,
    canCommentTasks,
    canDeleteTasks,
  } = useProject();

  const isEditing = Boolean(activeModalIssue);
  const isOpen = isCreateModalOpen || isEditing;
  const canEdit = isEditing ? canWriteTasks : canCreateTasks;
  const lockedDueDate = isEditing && Boolean(activeProjectId);
  const savedDueDate = activeModalIssue?.dueDate ?? '';

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [columnId, setColumnId] = useState('');
  const [priority, setPriority] = useState('medium');
  const [assigneeId, setAssigneeId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [saving, setSaving] = useState(false);
  const [labels, setLabels] = useState([]);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [newCommentContent, setNewCommentContent] = useState('');

  const visibleLabels = canEdit ? projectLabels.map((l) => l.name) : labels;

  useEffect(() => {
    if (activeModalIssue) {
      setTitle(activeModalIssue.title);
      setDescription(activeModalIssue.description || '');
      setColumnId(activeModalIssue.columnId || columns[0]?.id || '');
      setPriority(activeModalIssue.priority || 'medium');
      setAssigneeId(activeModalIssue.assigneeId || '');
      setLabels(activeModalIssue.labels || []);
    } else {
      setTitle('');
      setDescription('');
      setColumnId(createDefaultColumnId || columns[0]?.id || '');
      setPriority('medium');
      setAssigneeId(currentUser?.id || members[0]?.id || '');
      setLabels([]);
    }
  }, [activeModalIssue, createDefaultColumnId, columns, currentUser, members]);

  useEffect(() => {
    setDueDate(isEditing ? savedDueDate : '');
  }, [isOpen, isEditing, activeModalIssue?.id, savedDueDate]);

  if (!isOpen) return null;

  const closeModal = () => {
    setIsCreateModalOpen(false);
    setActiveModalIssue(null);
    onCloseLink?.();
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!canEdit || saving || !title.trim() || (!isEditing && !dueDate)) return;

    const details = { title, description, columnId, priority, assigneeId, labels, ...(!lockedDueDate && { dueDate }) };
    setSaving(true);
    try {
      const saved = isEditing ? await updateIssue(activeModalIssue.id, details) : await createIssue(details);
      if (saved) closeModal();
    } finally {
      setSaving(false);
    }
  };

  const handleAddSubtask = (e) => {
    e.preventDefault();
    if (!canWriteTasks || !newSubtaskTitle.trim() || !activeModalIssue) return;
    addSubtask(activeModalIssue.id, newSubtaskTitle);
    setNewSubtaskTitle('');
  };

  const handleAddComment = (e) => {
    e.preventDefault();
    if (!canCommentTasks || !newCommentContent.trim() || !activeModalIssue) return;
    addComment(activeModalIssue.id, newCommentContent);
    setNewCommentContent('');
  };

  const toggleLabel = (lbl) => {
    setLabels((prev) =>
      prev.includes(lbl) ? prev.filter((item) => item !== lbl) : [...prev, lbl]
    );
  };

  const columnDropdownOptions = columns.map((col) => ({
    value: col.id,
    label: col.title,
    sublabel: col.wipLimit ? `Giới hạn: ${col.wipLimit} thẻ` : 'Không giới hạn',
    badge: col.id.replace('col-', '').toUpperCase(),
    icon: <PlaneStatusIcon columnId={col.id} stateGroup={col.statusGroup} />,
  }));

  const priorityDropdownOptions = [
    {
      value: 'urgent',
      label: 'Urgent',
      sublabel: 'Khẩn cấp - Cần làm ngay',
      badge: 'URG',
      icon: <PlanePriorityIcon priority="urgent" />,
    },
    {
      value: 'high',
      label: 'High',
      sublabel: 'Ưu tiên cao',
      badge: 'HI',
      icon: <PlanePriorityIcon priority="high" />,
    },
    {
      value: 'medium',
      label: 'Medium',
      sublabel: 'Ưu tiên bình thường',
      badge: 'MED',
      icon: <PlanePriorityIcon priority="medium" />,
    },
    {
      value: 'low',
      label: 'Low',
      sublabel: 'Ưu tiên thấp',
      badge: 'LOW',
      icon: <PlanePriorityIcon priority="low" />,
    },
  ];

  const assigneeDropdownOptions = members.map((m) => ({
    value: m.id,
    label: m.name,
    sublabel: m.email || m.role,
    badge: m.role?.slice(0, 3).toUpperCase() || 'MEM',
    icon: <PlaneAvatar user={m} size="w-5 h-5" />,
  }));

  const subtasksList = activeModalIssue?.subtasks || [];
  const completedSubtasks = subtasksList.filter((s) => s.completed).length;
  const totalSubtasks = subtasksList.length;
  const progressPct = totalSubtasks > 0 ? Math.round((completedSubtasks / totalSubtasks) * 100) : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs select-none">
      <div className="relative flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl border border-[#e2e8f0] bg-white shadow-2xl dark:border-[#1e293b] dark:bg-[#0c111d] animate-fade-in">
        <div className="flex items-center justify-between border-b border-[#e2e8f0] px-5 py-3.5 dark:border-[#1e293b]">
          <div className="flex items-center gap-2">
            <span className="flex h-5 w-5 items-center justify-center rounded bg-[#3f76ff] text-white p-1 shrink-0">
              <PlaneLogo width="12" height="9" color="#ffffff" />
            </span>
            <span className="flex h-5 px-1.5 items-center justify-center rounded bg-[#eef2ff] font-mono text-[10px] font-bold text-[#3f76ff] dark:bg-[#1e293b] dark:text-[#3f76ff]">
              {isEditing ? activeModalIssue.key : 'NEW'}
            </span>
            <h3 className="text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc]">
              {isEditing ? `Chi tiết công việc ${activeModalIssue.key}` : 'Tạo thẻ công việc mới'}
            </h3>
          </div>
          <button
            onClick={closeModal}
            className="rounded p-1 text-[#64748b] hover:bg-[#f1f5f9] hover:text-[#0f172a] dark:text-[#94a3b8] dark:hover:bg-[#1e293b] dark:hover:text-white cursor-pointer"
          >
            <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSave} className="flex flex-1 flex-col overflow-y-auto p-5">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <div className="lg:col-span-2 space-y-4">
              <div>
                <input
                  type="text"
                  required
                  readOnly={!canEdit}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Tiêu đề công việc..."
                  className="w-full text-base sm:text-lg font-bold text-[#0f172a] placeholder-[#94a3b8] focus:outline-hidden pb-1.5 border-b border-[#e2e8f0] focus:border-[#3f76ff] dark:border-[#1e293b] dark:focus:border-[#3f76ff] dark:text-white transition-colors"
                />
              </div>

              <div>
                <textarea
                  rows={4}
                  readOnly={!canEdit}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Thêm mô tả, nội dung chi tiết công việc..."
                  className="w-full rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3.5 py-2.5 text-xs text-[#0f172a] placeholder-[#94a3b8] focus:border-[#3f76ff] focus:outline-hidden dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-white"
                />
              </div>

              {isEditing && (
                <div className="border-t border-[#f1f5f9] pt-4 dark:border-[#1e293b]">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-[11px] font-semibold text-[#64748b] uppercase tracking-wider dark:text-[#94a3b8]">
                      Checklist con ({completedSubtasks}/{totalSubtasks})
                    </h4>
                    {totalSubtasks > 0 && (
                      <span className="font-mono text-[11px] font-semibold text-[#3f76ff]">
                        {progressPct}%
                      </span>
                    )}
                  </div>

                  {totalSubtasks > 0 && (
                    <div className="w-full h-2 rounded-full bg-[#e2e8f0] dark:bg-[#1e293b] mb-3 p-0.5 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          progressPct === 100
                            ? 'bg-linear-to-r from-emerald-500 to-teal-400'
                            : 'bg-linear-to-r from-blue-500 to-indigo-500'
                        }`}
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  )}

                  <div className="space-y-1.5 mb-2.5">
                    {subtasksList.map((st) => (
                      <label
                        key={st.id}
                        className="flex items-center gap-2.5 rounded-xl p-2"
                      >
                        <input
                          type="checkbox"
                          checked={st.completed}
                          disabled={!canWriteTasks}
                          onChange={() => toggleSubtask(activeModalIssue.id, st.id)}
                          className="h-4 w-4 rounded border-[#cbd5e1] text-[#3f76ff] focus:ring-[#3f76ff] cursor-pointer"
                        />
                        <span
                          className={`text-xs ${
                            st.completed
                              ? 'line-through text-[#94a3b8]'
                              : 'text-[#0f172a] dark:text-[#f8fafc]'
                          }`}
                        >
                          {st.title}
                        </span>
                      </label>
                    ))}
                  </div>

                  {canWriteTasks && <div className="flex gap-2">
                    <input
                      type="text"
                      value={newSubtaskTitle}
                      onChange={(e) => setNewSubtaskTitle(e.target.value)}
                      placeholder="+ Thêm mục con..."
                      className="flex-1 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3 py-1.5 text-xs text-[#0f172a] dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={handleAddSubtask}
                      className="rounded-xl bg-[#f1f5f9] px-3.5 py-1.5 text-xs font-medium text-[#475569] hover:bg-[#e2e8f0] dark:bg-[#1e293b] dark:text-white cursor-pointer transition-colors"
                    >
                      Thêm
                    </button>
                  </div>}
                </div>
              )}

              {isEditing && (
                <div className="border-t border-[#f1f5f9] pt-4 dark:border-[#1e293b]">
                  <h4 className="text-[11px] font-semibold text-[#64748b] uppercase tracking-wider dark:text-[#94a3b8] mb-2">
                    Bình luận trao đổi
                  </h4>
                  <div className="space-y-2 mb-2.5 max-h-36 overflow-y-auto">
                    {(activeModalIssue.comments || []).map((cm) => (
                      <div
                        key={cm.id}
                        className="rounded-xl bg-[#f8fafc] p-2.5 text-xs dark:bg-[#131b2e]"
                      >
                        <div className="flex items-center justify-between text-[#64748b] mb-1">
                          <span className="font-semibold text-[#0f172a] dark:text-[#f8fafc]">
                            {cm.authorName}
                          </span>
                          <span className="text-[10px] text-[#94a3b8]">
                            {new Date(cm.createdAt).toLocaleTimeString()}
                          </span>
                        </div>
                        <p className="text-[#0f172a] dark:text-[#cbd5e1]">{cm.content}</p>
                      </div>
                    ))}
                  </div>

                  {canCommentTasks && <div className="flex gap-2">
                    <input
                      type="text"
                      value={newCommentContent}
                      onChange={(e) => setNewCommentContent(e.target.value)}
                      placeholder="Viết phản hồi..."
                      className="flex-1 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3 py-1.5 text-xs text-[#0f172a] dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={handleAddComment}
                      className="rounded-xl bg-[#3f76ff] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#2b64f3] cursor-pointer transition-colors"
                    >
                      Gửi
                    </button>
                  </div>}
                </div>
              )}
            </div>

            <div className="space-y-4 rounded-2xl bg-[#f8fafc] p-4 dark:bg-[#131b2e] border border-[#e2e8f0] dark:border-[#1e293b]">
              <div>
                <label className="block text-[11px] font-semibold text-[#64748b] uppercase dark:text-[#94a3b8] mb-1.5">
                  Trạng thái
                </label>
                <PlaneDropdown
                  disabled={!canEdit}
                  value={columnId}
                  onChange={setColumnId}
                  options={columnDropdownOptions}
                  searchPlaceholder="Tìm trạng thái..."
                  dropdownWidth="w-64"
                  variant="select"
                  className="w-full"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#64748b] uppercase dark:text-[#94a3b8] mb-1.5">
                  Độ ưu tiên
                </label>
                <PlaneDropdown
                  disabled={!canEdit}
                  value={priority}
                  onChange={setPriority}
                  options={priorityDropdownOptions}
                  searchPlaceholder="Tìm mức độ..."
                  dropdownWidth="w-64"
                  variant="select"
                  className="w-full"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#64748b] uppercase dark:text-[#94a3b8] mb-1.5">
                  Người thực hiện
                </label>
                <PlaneDropdown
                  disabled={!canEdit}
                  value={assigneeId}
                  onChange={setAssigneeId}
                  options={assigneeDropdownOptions}
                  searchPlaceholder="Tìm thành viên..."
                  dropdownWidth="w-64"
                  variant="select"
                  className="w-full"
                />
              </div>

              <div>
                <label htmlFor="task-modal-due-date" className="block text-[11px] font-semibold text-[#64748b] uppercase dark:text-[#94a3b8] mb-1.5">
                  Hạn chót (Due date)
                </label>
                <input
                  id="task-modal-due-date"
                  type="date"
                  disabled={!canEdit || lockedDueDate || saving}
                  required={!isEditing}
                  min={isEditing ? undefined : taskCalendarDay()}
                  value={lockedDueDate ? savedDueDate : dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-xs font-medium text-[#0f172a] dark:border-[#1e293b] dark:bg-[#0c111d] dark:text-white cursor-pointer transition-colors"
                />
                {lockedDueDate && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Hạn chót chỉ thay đổi khi yêu cầu gia hạn được duyệt.</p>}
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#64748b] uppercase dark:text-[#94a3b8] mb-1.5">
                  Nhãn phân loại (Labels)
                </label>
                {visibleLabels.length === 0 ? (
                  <p className="text-[11px] text-[#94a3b8]">Chưa có nhãn dán</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {visibleLabels.map((lbl) => {
                      const isAttached = labels.includes(lbl);
                      return (
                        <button
                          key={lbl}
                          type="button"
                          disabled={!canEdit}
                          onClick={() => toggleLabel(lbl)}
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
                            isAttached
                              ? 'bg-[#3f76ff] text-white'
                              : 'bg-white text-[#64748b] border border-[#e2e8f0] hover:border-[#cbd5e1] dark:bg-[#0c111d] dark:border-[#1e293b] dark:text-[#94a3b8]'
                          }`}
                        >
                          <span>{lbl}</span>
                          {isAttached && canEdit && <span>✕</span>}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {isEditing && canDeleteTasks && (
                <div className="pt-2 border-t border-[#e2e8f0] dark:border-[#1e293b]">
                  <button
                    type="button"
                    onClick={() => deleteIssue(activeModalIssue.id)}
                    className="w-full rounded-xl border border-[#fee2e2] bg-[#fef2f2] py-2 text-xs font-semibold text-[#ef4444] hover:bg-[#fee2e2] dark:border-[#450a0a] dark:bg-[#450a0a]/30 dark:text-[#f87171] cursor-pointer transition-colors"
                  >
                    Xóa thẻ công việc này
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="mt-5 flex items-center justify-end gap-2.5 border-t border-[#e2e8f0] pt-3.5 dark:border-[#1e293b]">
            <button
              type="button"
              onClick={closeModal}
              className="rounded-xl px-4 py-2 text-xs font-medium text-[#64748b] hover:bg-[#f1f5f9] dark:text-[#94a3b8] dark:hover:bg-[#1e293b] cursor-pointer"
            >
              {canEdit ? 'Hủy' : 'Đóng'}
            </button>
            {canEdit && (
              <button
                type="submit"
                disabled={saving || (!isEditing && !dueDate)}
                className="rounded-xl bg-[#3f76ff] px-5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#2b64f3] cursor-pointer"
              >
                {saving ? 'Đang lưu…' : isEditing ? 'Lưu thay đổi' : 'Tạo mới'}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
