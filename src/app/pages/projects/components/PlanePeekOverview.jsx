import { useState, useEffect, useMemo } from 'react';
import { taskCalendarDay } from 'src/features/kanban/constants';
import { listTaskOptions } from 'src/features/evidence/api';
import { ACTIVE_PROJECT_STORAGE_KEY } from 'src/features/evidence/constants';
import { TaskResultsPanel } from 'src/features/task-results/components/TaskResultsPanel';
import { resolveBackendTaskId } from 'src/features/task-results/utils';
import { useProject } from '../context/ProjectContext';
import { PlaneDropdown } from './PlaneDropdown';
import { PlanePriorityIcon } from './PlanePriorityIcon';
import { PlaneStatusIcon } from './PlaneStatusIcon';
import PlaneAvatar from './PlaneAvatar';

export function PlanePeekOverview({ onCloseLink } = {}) {
  const {
    activeProjectId,
    columns,
    issues,
    members,
    labels: projectLabels,
    projectMeta,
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
    peekMode,
    setPeekMode,
  } = useProject();

  const isEditing = Boolean(activeModalIssue);
  const isOpen = isCreateModalOpen || isEditing;
  const isOnBoard = !activeModalIssue?.openedFromLink || issues.some(({ id }) => id === activeModalIssue.id);
  const canEdit = isEditing ? canWriteTasks && isOnBoard : canCreateTasks;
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
  const [estimate, setEstimate] = useState(3);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [newCommentContent, setNewCommentContent] = useState('');
  const [activeTab, setActiveTab] = useState('comments');
  const [copied, setCopied] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [linkedBoardTaskId, setLinkedBoardTaskId] = useState('');
  const [boardTaskOptions, setBoardTaskOptions] = useState([]);

  const visibleLabels = canEdit ? projectLabels.map((l) => l.name) : labels;

  useEffect(() => {
    if (activeModalIssue) {
      setTitle(activeModalIssue.title);
      setDescription(activeModalIssue.description || '');
      setColumnId(activeModalIssue.columnId || columns[0]?.id || '');
      setPriority(activeModalIssue.priority || 'medium');
      setAssigneeId(activeModalIssue.assigneeId || '');
      setLabels(activeModalIssue.labels || []);
      setEstimate(activeModalIssue.estimate || 3);
    } else {
      setTitle('');
      setDescription('');
      setColumnId(createDefaultColumnId || columns[0]?.id || '');
      setPriority('medium');
      setAssigneeId(currentUser?.id || members[0]?.id || '');
      setLabels([]);
      setEstimate(3);
    }
  }, [activeModalIssue, createDefaultColumnId, columns, currentUser, members]);

  useEffect(() => {
    setDueDate(isEditing ? savedDueDate : '');
  }, [isOpen, isEditing, activeModalIssue?.id, savedDueDate]);

  const resultProjectId = activeModalIssue?.projectId || activeProjectId || localStorage.getItem(ACTIVE_PROJECT_STORAGE_KEY) || '';
  const resolvedIssueTaskId = useMemo(() => resolveBackendTaskId(activeModalIssue), [activeModalIssue]);
  const resultTaskId = resolvedIssueTaskId || linkedBoardTaskId || '';

  useEffect(() => {
    setLinkedBoardTaskId('');
  }, [activeModalIssue?.id]);

  useEffect(() => {
    if (activeTab !== 'results' || !resultProjectId || resolvedIssueTaskId) {
      setBoardTaskOptions([]);
      return undefined;
    }
    const controller = new AbortController();
    listTaskOptions(resultProjectId, controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) setBoardTaskOptions(Array.isArray(items) ? items : []);
      })
      .catch(() => {
        if (!controller.signal.aborted) setBoardTaskOptions([]);
      });
    return () => controller.abort();
  }, [activeTab, resultProjectId, resolvedIssueTaskId]);

  if (!isOpen) return null;

  const closePeek = () => {
    setIsCreateModalOpen(false);
    setActiveModalIssue(null);
    onCloseLink?.();
  };

  const handleSave = async (e) => {
    if (e) e.preventDefault();
    if (!canEdit || saving || !title.trim() || (!isEditing && !dueDate)) return;

    const details = { title, description, columnId, priority, assigneeId, labels, estimate, ...(!lockedDueDate && { dueDate }) };
    setSaving(true);
    try {
      const saved = isEditing ? await updateIssue(activeModalIssue.id, details) : await createIssue(details);
      if (saved) closePeek();
    } finally {
      setSaving(false);
    }
  };

  const handleCopyLink = () => {
    const text = isEditing ? `${window.location.origin}/projects/issues/${activeModalIssue.key}` : window.location.href;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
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

  const insertMarkdown = (syntax) => {
    setDescription((prev) => `${prev}\n${syntax} `);
  };

  const columnDropdownOptions = columns.map((col) => ({
    value: col.id,
    label: col.title,
    sublabel: col.wipLimit ? `Giới hạn: ${col.wipLimit} thẻ` : 'Không giới hạn',
    badge: col.id.replace('col-', '').toUpperCase(),
    icon: <PlaneStatusIcon columnId={col.id} />,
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
      sublabel: 'Ưu tiên trung bình',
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

  const getContainerClasses = () => {
    if (peekMode === 'full-screen') {
      return 'fixed inset-0 z-50 bg-white dark:bg-[#0c111d] flex flex-col overflow-hidden animate-fade-in';
    }
    if (peekMode === 'side-peek') {
      return 'fixed top-0 bottom-0 right-0 z-50 w-full sm:w-[680px] lg:w-[740px] bg-white dark:bg-[#0c111d] border-l border-[#e2e8f0] dark:border-[#1e293b] shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-right duration-200';
    }
    return 'relative flex max-h-[90vh] w-full max-w-4xl flex-col rounded-2xl border border-[#e2e8f0] bg-white shadow-2xl dark:border-[#1e293b] dark:bg-[#0c111d] overflow-hidden animate-fade-in';
  };

  return (
    <div className={peekMode === 'modal' ? 'fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs select-none' : ''}>
      {peekMode === 'side-peek' && (
        <div onClick={closePeek} className="fixed inset-0 z-40 bg-black/25 backdrop-blur-xs select-none" />
      )}

      <div className={getContainerClasses()}>
        <div className="flex items-center justify-between border-b border-[#e2e8f0] px-5 py-3 dark:border-[#1e293b] shrink-0 bg-white dark:bg-[#0c111d]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={closePeek}
              title="Đóng (ESC)"
              className="p-1 rounded-md text-[#64748b] hover:bg-[#f1f5f9] hover:text-[#0f172a] dark:text-[#94a3b8] dark:hover:bg-[#1e293b] dark:hover:text-white cursor-pointer transition-colors"
            >
              {peekMode === 'side-peek' ? (
                <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M12.293 5.293a1 1 0 011.414 0l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-2.293-2.293a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
              ) : (
                <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
              )}
            </button>

            <div className="h-4 w-px bg-[#e2e8f0] dark:bg-[#1e293b]" />

            <div className="flex items-center gap-1.5 font-mono text-xs font-semibold text-[#64748b] dark:text-[#94a3b8]">
              <span>{projectMeta.name || 'Dự án'}</span>
              <span>/</span>
              <span className="text-[#3f76ff]">{isEditing ? activeModalIssue.key : 'NEW ISSUE'}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-0.5 dark:border-[#1e293b] dark:bg-[#131b2e]">
              <button
                type="button"
                onClick={() => setPeekMode('side-peek')}
                title="Chế độ ngăn kéo trượt bên phải (Side Peek)"
                className={`p-1 rounded-md text-xs cursor-pointer transition-colors ${
                  peekMode === 'side-peek'
                    ? 'bg-white shadow-xs text-[#3f76ff] dark:bg-[#1e293b] dark:text-white'
                    : 'text-[#64748b] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-white'
                }`}
              >
                <svg className="w-3.5 h-3.5" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M3 4a1 1 0 011-1h12a1 1 0 011 1v12a1 1 0 01-1 1H4a1 1 0 01-1-1V4zm11 1v10h2V5h-2z" clipRule="evenodd" />
                </svg>
              </button>

              <button
                type="button"
                onClick={() => setPeekMode('modal')}
                title="Chế độ hộp thoại căn giữa (Modal)"
                className={`p-1 rounded-md text-xs cursor-pointer transition-colors ${
                  peekMode === 'modal'
                    ? 'bg-white shadow-xs text-[#3f76ff] dark:bg-[#1e293b] dark:text-white'
                    : 'text-[#64748b] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-white'
                }`}
              >
                <svg className="w-3.5 h-3.5" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M5 3a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2V5a2 2 0 00-2-2H5zm0 2h10v10H5V5z" clipRule="evenodd" />
                </svg>
              </button>

              <button
                type="button"
                onClick={() => setPeekMode('full-screen')}
                title="Chế độ toàn màn hình (Full Screen)"
                className={`p-1 rounded-md text-xs cursor-pointer transition-colors ${
                  peekMode === 'full-screen'
                    ? 'bg-white shadow-xs text-[#3f76ff] dark:bg-[#1e293b] dark:text-white'
                    : 'text-[#64748b] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-white'
                }`}
              >
                <svg className="w-3.5 h-3.5" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M3 4a1 1 0 011-1h4a1 1 0 010 2H6.414l3.293 3.293a1 1 0 01-1.414 1.414L5 6.414V8a1 1 0 01-2 0V4zm9 1a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 11-2 0V6.414l-3.293 3.293a1 1 0 11-1.414-1.414L13.586 5H12a1 1 0 01-1-1z" clipRule="evenodd" />
                </svg>
              </button>
            </div>

            <button
              type="button"
              onClick={handleCopyLink}
              title="Sao chép liên kết thẻ"
              className="p-1.5 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] text-[#64748b] hover:bg-[#f1f5f9] dark:text-[#94a3b8] dark:hover:bg-[#1e293b] cursor-pointer transition-colors"
            >
              {copied ? (
                <span className="text-[11px] font-bold text-[#10b981]">Đã chép!</span>
              ) : (
                <svg className="w-3.5 h-3.5" viewBox="0 0 20 20" fill="currentColor">
                  <path d="M12.586 4.586a2 2 0 112.828 2.828l-3 3a2 2 0 01-2.828 0 1 1 0 00-1.414 1.414 4 4 0 005.656 0l3-3a4 4 0 00-5.656-5.656l-1.5 1.5a1 1 0 101.414 1.414l1.5-1.5zm-5 5a2 2 0 012.828 0 1 1 0 101.414-1.414 4 4 0 00-5.656 0l-3 3a4 4 0 105.656 5.656l1.5-1.5a1 1 0 10-1.414-1.414l-1.5 1.5a2 2 0 11-2.828-2.828l3-3z" />
                </svg>
              )}
            </button>

            {isEditing && canDeleteTasks && isOnBoard && (
              <button
                type="button"
                onClick={() => {
                  deleteIssue(activeModalIssue.id);
                  closePeek();
                }}
                title="Xóa thẻ này"
                className="p-1.5 rounded-lg border border-[#fee2e2] text-[#ef4444] hover:bg-[#fee2e2] dark:border-[#450a0a] dark:hover:bg-[#450a0a]/50 cursor-pointer transition-colors"
              >
                <svg className="w-3.5 h-3.5" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
              </button>
            )}
          </div>
        </div>

        <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-6 flex flex-col justify-between">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <div>
                <input
                  type="text"
                  readOnly={!canEdit}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Tiêu đề công việc... (VD: Thiết kế cấu trúc Database)"
                  className="w-full text-lg sm:text-xl font-bold text-[#0f172a] dark:text-[#f8fafc] placeholder-[#94a3b8] bg-transparent border-0 focus:outline-hidden"
                  required
                />
              </div>

              <div>
                {canEdit && <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5 text-xs text-[#64748b] dark:text-[#94a3b8]">
                    <button
                      type="button"
                      onClick={() => insertMarkdown('**In đậm**')}
                      className="px-2 py-1 rounded hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b] font-bold"
                    >
                      B
                    </button>
                    <button
                      type="button"
                      onClick={() => insertMarkdown('*In nghiêng*')}
                      className="px-2 py-1 rounded hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b] italic"
                    >
                      I
                    </button>
                    <button
                      type="button"
                      onClick={() => insertMarkdown('`code`')}
                      className="px-2 py-1 rounded hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b] font-mono"
                    >
                      &lt;&gt;
                    </button>
                    <button
                      type="button"
                      onClick={() => insertMarkdown('- ')}
                      className="px-2 py-1 rounded hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b]"
                    >
                      • Danh sách
                    </button>
                    <button
                      type="button"
                      onClick={() => insertMarkdown('> ')}
                      className="px-2 py-1 rounded hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b]"
                    >
                      &ldquo; Trích dẫn
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowPreview(!showPreview)}
                    className="text-xs font-semibold text-[#3f76ff] hover:underline cursor-pointer"
                  >
                    {showPreview ? 'Chỉnh sửa' : 'Xem trước'}
                  </button>
                </div>}

                {!canEdit || showPreview ? (
                  <div className="min-h-[140px] p-3 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] dark:border-[#1e293b] dark:bg-[#131b2e] text-xs text-[#0f172a] dark:text-[#f8fafc] whitespace-pre-wrap">
                    {description || 'Không có mô tả nào.'}
                  </div>
                ) : (
                  <textarea
                    rows={6}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Thêm mô tả chi tiết, đặc tả API, checklist hoặc ghi chú kỹ thuật... (Hỗ trợ Markdown)"
                    className="w-full p-3 rounded-xl border border-[#e2e8f0] bg-white dark:border-[#1e293b] dark:bg-[#131b2e] text-xs text-[#0f172a] dark:text-[#f8fafc] placeholder-[#94a3b8] focus:border-[#3f76ff] focus:outline-hidden"
                  />
                )}
              </div>

              {isEditing && (
                <div className="rounded-xl border border-[#e2e8f0] bg-white p-4 dark:border-[#1e293b] dark:bg-[#131b2e] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc]">
                      Danh sách công việc phụ ({completedSubtasks}/{totalSubtasks})
                    </span>
                    <span className="text-xs font-semibold text-[#3f76ff]">{progressPct}%</span>
                  </div>

                  {totalSubtasks > 0 && (
                    <div className="h-2 w-full rounded-full bg-[#e2e8f0] dark:bg-[#1e293b] p-0.5 overflow-hidden">
                      <div
                        style={{ width: `${progressPct}%` }}
                        className={`h-full rounded-full transition-all duration-300 ${
                          progressPct === 100
                            ? 'bg-linear-to-r from-emerald-500 to-teal-400'
                            : 'bg-linear-to-r from-blue-500 to-indigo-500'
                        }`}
                      />
                    </div>
                  )}

                  <div className="space-y-1.5 pt-1">
                    {subtasksList.map((st) => (
                      <div
                        key={st.id}
                        className="flex items-center gap-2.5 p-1.5 rounded-lg hover:bg-[#f8fafc] dark:hover:bg-[#1a2333] transition-colors"
                      >
                        <input
                          type="checkbox"
                          disabled={!canEdit}
                          checked={st.completed}
                          onChange={() => toggleSubtask(activeModalIssue.id, st.id)}
                          className="h-4 w-4 rounded border-[#cbd5e1] text-[#3f76ff] focus:ring-[#3f76ff] cursor-pointer"
                        />
                        <span
                          className={`text-xs flex-1 ${
                            st.completed
                              ? 'line-through text-[#94a3b8]'
                              : 'text-[#0f172a] dark:text-[#f8fafc]'
                          }`}
                        >
                          {st.title}
                        </span>
                      </div>
                    ))}
                  </div>

                  {canWriteTasks && <div className="pt-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={newSubtaskTitle}
                        onChange={(e) => setNewSubtaskTitle(e.target.value)}
                        placeholder="+ Thêm mục công việc phụ..."
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleAddSubtask(e);
                        }}
                        className="flex-1 h-8 px-3 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] dark:border-[#1e293b] dark:bg-[#0c111d] text-xs text-[#0f172a] dark:text-[#f8fafc] focus:outline-hidden focus:border-[#3f76ff]"
                      />
                      <button
                        type="button"
                        onClick={handleAddSubtask}
                        className="h-8 px-3 rounded-lg bg-[#3f76ff] text-white text-xs font-semibold cursor-pointer hover:bg-[#2b64f3]"
                      >
                        Thêm
                      </button>
                    </div>
                  </div>}
                </div>
              )}

              {isEditing && (
                <div className="rounded-xl border border-[#e2e8f0] bg-white p-4 dark:border-[#1e293b] dark:bg-[#131b2e] space-y-3">
                  <div className="flex items-center gap-4 border-b border-[#e2e8f0] dark:border-[#1e293b] pb-2 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => setActiveTab('comments')}
                      className={`pb-1 cursor-pointer transition-colors ${
                        activeTab === 'comments'
                          ? 'border-b-2 border-[#3f76ff] text-[#3f76ff]'
                          : 'text-[#64748b] dark:text-[#94a3b8]'
                      }`}
                    >
                      Bình luận ({(activeModalIssue.comments || []).length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('activity')}
                      className={`pb-1 cursor-pointer transition-colors ${
                        activeTab === 'activity'
                          ? 'border-b-2 border-[#3f76ff] text-[#3f76ff]'
                          : 'text-[#64748b] dark:text-[#94a3b8]'
                      }`}
                    >
                      Lịch sử thay đổi
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('results')}
                      className={`pb-1 cursor-pointer transition-colors ${
                        activeTab === 'results'
                          ? 'border-b-2 border-[#3f76ff] text-[#3f76ff]'
                          : 'text-[#64748b] dark:text-[#94a3b8]'
                      }`}
                    >
                      Kết quả
                    </button>
                  </div>

                  {activeTab === 'comments' && (
                    <div className="space-y-3">
                      <div className="space-y-2 max-h-48 overflow-y-auto">
                        {(activeModalIssue.comments || []).map((cm) => (
                          <div key={cm.id} className="p-2.5 rounded-lg bg-[#f8fafc] dark:bg-[#0c111d] space-y-1">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-bold text-[#0f172a] dark:text-[#f8fafc]">{cm.authorName}</span>
                              <span className="text-[#94a3b8]">
                                {new Date(cm.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>
                            <p className="text-xs text-[#475569] dark:text-[#cbd5e1]">{cm.content}</p>
                          </div>
                        ))}

                        {(!activeModalIssue.comments || activeModalIssue.comments.length === 0) && (
                          <p className="text-xs text-[#94a3b8] text-center py-4">Chưa có bình luận nào</p>
                        )}
                      </div>

                      {canCommentTasks && isOnBoard && <div className="flex items-center gap-2 pt-2">
                        <input
                          type="text"
                          value={newCommentContent}
                          onChange={(e) => setNewCommentContent(e.target.value)}
                          placeholder="Viết bình luận hoặc trao đổi..."
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleAddComment(e);
                          }}
                          className="flex-1 h-8 px-3 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] dark:border-[#1e293b] dark:bg-[#0c111d] text-xs text-[#0f172a] dark:text-[#f8fafc] focus:outline-hidden focus:border-[#3f76ff]"
                        />
                        <button
                          type="button"
                          onClick={handleAddComment}
                          className="h-8 px-3 rounded-lg bg-[#3f76ff] text-white text-xs font-semibold cursor-pointer hover:bg-[#2b64f3]"
                        >
                          Gửi
                        </button>
                      </div>}
                    </div>
                  )}

                  {activeTab === 'activity' && (
                    <div className="py-2 text-xs text-[#64748b] dark:text-[#94a3b8] space-y-2">
                      <div className="flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#10b981]" />
                        <span>Thẻ được khởi tạo vào {new Date(activeModalIssue.createdAt).toLocaleDateString()}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#3f76ff]" />
                        <span>Đang giao việc cho {members.find((m) => m.id === assigneeId)?.name}</span>
                      </div>
                    </div>
                  )}

                  {activeTab === 'results' && (
                    <div className="space-y-3 pt-1">
                      {!resultProjectId && (
                        <p className="py-4 text-center text-xs text-[#94a3b8]">
                          Chưa chọn dự án backend — mở Minh chứng / Kho tài liệu một lần để gắn dự án đang làm việc.
                        </p>
                      )}
                      {resultProjectId && !resolvedIssueTaskId && (
                        <label className="block space-y-1 text-[11px] font-medium text-[#64748b] dark:text-[#94a3b8]">
                          Chọn task trên board để nộp / duyệt kết quả
                          <select
                            value={linkedBoardTaskId}
                            onChange={(e) => setLinkedBoardTaskId(e.target.value)}
                            className="h-8 w-full rounded-lg border border-[#e2e8f0] bg-white px-2 text-xs text-[#0f172a] dark:border-[#1e293b] dark:bg-[#0c111d] dark:text-[#f8fafc]"
                          >
                            <option value="">— Chọn task —</option>
                            {boardTaskOptions.map((task) => (
                              <option key={task.id} value={task.id}>
                                {[task.code, task.title].filter(Boolean).join(' · ') || task.id}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                      {resultProjectId && resultTaskId ? (
                        <TaskResultsPanel projectId={resultProjectId} taskId={resultTaskId} />
                      ) : resultProjectId ? (
                        <p className="py-2 text-center text-xs text-[#94a3b8]">
                          Chọn task ở trên để xem lịch sử nộp và duyệt kết quả.
                        </p>
                      ) : null}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-4">
              <div className="rounded-xl border border-[#e2e8f0] bg-white p-4 dark:border-[#1e293b] dark:bg-[#131b2e] space-y-3.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#94a3b8]">
                  Thuộc tính thẻ
                </div>

                <div>
                  <label className="text-[11px] font-medium text-[#64748b] dark:text-[#94a3b8] block mb-1">
                    Trạng thái
                  </label>
                  <PlaneDropdown
                    disabled={!canEdit}
                    value={columnId}
                    onChange={setColumnId}
                    options={columnDropdownOptions}
                    variant="select"
                    searchPlaceholder="Chọn cột..."
                  />
                </div>

                <div>
                  <label className="text-[11px] font-medium text-[#64748b] dark:text-[#94a3b8] block mb-1">
                    Độ ưu tiên
                  </label>
                  <PlaneDropdown
                    disabled={!canEdit}
                    value={priority}
                    onChange={setPriority}
                    options={priorityDropdownOptions}
                    variant="select"
                    searchPlaceholder="Chọn mức ưu tiên..."
                  />
                </div>

                <div>
                  <label className="text-[11px] font-medium text-[#64748b] dark:text-[#94a3b8] block mb-1">
                    Người thực hiện
                  </label>
                  <PlaneDropdown
                    disabled={!canEdit}
                    value={assigneeId}
                    onChange={setAssigneeId}
                    options={assigneeDropdownOptions}
                    variant="select"
                    searchPlaceholder="Chọn thành viên..."
                  />
                </div>

                <div>
                  <label htmlFor="task-peek-due-date" className="text-[11px] font-medium text-[#64748b] dark:text-[#94a3b8] block mb-1">
                    Hạn chót
                  </label>
                  <input
                    id="task-peek-due-date"
                    type="date"
                    disabled={!canEdit || lockedDueDate || saving}
                    required={!isEditing}
                    min={isEditing ? undefined : taskCalendarDay()}
                    value={lockedDueDate ? savedDueDate : dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full h-8 px-2.5 rounded-xl border border-[#e2e8f0] bg-white dark:border-[#1e293b] dark:bg-[#131b2e] text-xs text-[#0f172a] dark:text-[#f8fafc] focus:outline-hidden focus:border-[#3f76ff]"
                  />
                  {lockedDueDate && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Hạn chót chỉ thay đổi khi yêu cầu gia hạn được duyệt.</p>}
                </div>

                <div>
                  <label className="text-[11px] font-medium text-[#64748b] dark:text-[#94a3b8] block mb-1">
                    Ước lượng Story Points
                  </label>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 5, 8].map((pts) => (
                      <button
                        key={pts}
                        type="button"
                        disabled={!canEdit}
                        onClick={() => setEstimate(pts)}
                        className={`h-7 w-7 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                          estimate === pts
                            ? 'bg-[#3f76ff] text-white shadow-xs'
                            : 'bg-[#f1f5f9] dark:bg-[#1e293b] text-[#64748b] dark:text-[#94a3b8] hover:bg-[#e2e8f0]'
                        }`}
                      >
                        {pts}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-medium text-[#64748b] dark:text-[#94a3b8] block mb-1.5">
                    Nhãn dán (Labels)
                  </label>
                  {visibleLabels.length === 0 ? (
                    <p className="text-[11px] text-[#94a3b8]">Chưa có nhãn dán nào</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {visibleLabels.map((lbl) => {
                        const isSelected = labels.includes(lbl);
                        return (
                          <button
                            key={lbl}
                            type="button"
                            disabled={!canEdit}
                            onClick={() => toggleLabel(lbl)}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-medium cursor-pointer transition-colors ${
                              isSelected
                                ? 'bg-[#3f76ff] text-white font-semibold'
                                : 'bg-[#f1f5f9] dark:bg-[#1e293b] text-[#64748b] dark:text-[#94a3b8] hover:bg-[#e2e8f0]'
                            }`}
                          >
                            {lbl}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-[#e2e8f0] dark:border-[#1e293b] flex items-center justify-between">
            {canEdit && (
              <span className="text-[11px] text-[#94a3b8]">
                Nhấn <kbd className="font-mono bg-[#f1f5f9] dark:bg-[#1e293b] px-1 py-0.5 rounded border border-[#e2e8f0] dark:border-[#334155]">⌘+Enter</kbd> hoặc click nút để lưu
              </span>
            )}

            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                onClick={closePeek}
                className="px-3.5 py-1.5 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] text-xs font-medium text-[#64748b] hover:bg-[#f1f5f9] dark:text-[#94a3b8] dark:hover:bg-[#1e293b] cursor-pointer"
              >
                {canEdit ? 'Hủy' : 'Đóng'}
              </button>
              {canEdit && (
                <button
                  type="submit"
                  disabled={saving || (!isEditing && !dueDate)}
                  className="px-4 py-1.5 rounded-lg bg-[#3f76ff] text-white text-xs font-semibold hover:bg-[#2b64f3] shadow-xs cursor-pointer"
                >
                  {saving ? 'Đang lưu…' : isEditing ? 'Lưu thay đổi' : 'Tạo thẻ mới'}
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
