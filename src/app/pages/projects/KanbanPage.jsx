import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useProject } from './context/ProjectContext';
import { PlaneIssueCard } from './components/PlaneIssueCard';
import { PlaneStatusIcon } from './components/PlaneStatusIcon';

export default function KanbanPage() {
  const navigate = useNavigate();
  const {
    activeProjectId,
    columns,
    filteredIssues,
    moveTask,
    addColumn,
    deleteColumn,
    createIssue,
  } = useProject();

  const [collapsedCols, setCollapsedCols] = useState([]);
  const [dragOverCol, setDragOverCol] = useState(null);
  const [newColTitle, setNewColTitle] = useState('');
  const [isAddingCol, setIsAddingCol] = useState(false);
  const [quickAddingCol, setQuickAddingCol] = useState(null);
  const [quickTitle, setQuickTitle] = useState('');

  const toggleCollapse = (colId) => {
    setCollapsedCols((prev) =>
      prev.includes(colId) ? prev.filter((id) => id !== colId) : [...prev, colId]
    );
  };

  const handleDragOver = (e, colId) => {
    e.preventDefault();
    if (dragOverCol !== colId) {
      setDragOverCol(colId);
    }
  };

  const handleDragLeave = (e, colId) => {
    e.preventDefault();
    if (dragOverCol === colId) {
      setDragOverCol(null);
    }
  };

  const handleDrop = (e, colId) => {
    e.preventDefault();
    const issueId = e.dataTransfer.getData('text/plain');
    if (issueId) {
      moveTask(issueId, colId);
    }
    setDragOverCol(null);
  };

  const handleAddColumn = (e) => {
    e.preventDefault();
    if (newColTitle.trim()) {
      addColumn(newColTitle.trim());
      setNewColTitle('');
      setIsAddingCol(false);
    }
  };

  const handleQuickAdd = (colId) => {
    if (quickTitle.trim()) {
      createIssue({
        title: quickTitle.trim(),
        columnId: colId,
        priority: 'medium',
      });
      setQuickTitle('');
      setQuickAddingCol(null);
    }
  };

  if (!activeProjectId && columns.length === 0) {
    return (
      <div className="h-full w-full flex items-center justify-center p-6 bg-[#f8fafc] dark:bg-[#0c111d]">
        <div className="max-w-md text-center space-y-3 rounded-2xl border border-dashed border-[#cbd5e1] dark:border-[#334155] p-8 bg-white dark:bg-[#131b2e]">
          <h3 className="text-sm font-bold text-[#0f172a] dark:text-[#f8fafc]">
            Chưa có dự án nào được chọn
          </h3>
          <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
            Hãy tạo workspace và dự án mới hoặc chọn một dự án hiện có để bắt đầu sử dụng bảng Kanban.
          </p>
          <button
            type="button"
            onClick={() => navigate('/projects/home')}
            className="px-4 py-2 rounded-lg bg-[#3f76ff] hover:bg-[#2b64f3] text-white text-xs font-semibold cursor-pointer"
          >
            Đi tới Trang chủ & Dự án
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full w-full overflow-x-auto p-4 lg:p-6 bg-[#f8fafc] dark:bg-[#0c111d] select-none">
      <div className="flex h-full items-start gap-3.5">
        {columns.map((col) => {
          const colIssues = filteredIssues.filter((i) => i.columnId === col.id);
          const isOverWip = col.wipLimit && colIssues.length > col.wipLimit;
          const isOver = dragOverCol === col.id;
          const isQuickAdding = quickAddingCol === col.id;
          const isCollapsed = collapsedCols.includes(col.id);

          if (isCollapsed) {
            return (
              <div
                key={col.id}
                onClick={() => toggleCollapse(col.id)}
                title={`Nhấn để mở rộng cột ${col.title}`}
                className="w-11 shrink-0 flex flex-col items-center py-4 rounded-xl border border-[#e2e8f0] bg-white dark:border-[#1e293b] dark:bg-[#131b2e] cursor-pointer hover:border-[#3f76ff] transition-all max-h-full"
              >
                <PlaneStatusIcon columnId={col.id} className="w-4 h-4 mb-3" />
                <span className="text-xs font-semibold text-[#64748b] dark:text-[#94a3b8] [writing-mode:vertical-lr] rotate-180 truncate">
                  {col.title}
                </span>
                <span className="mt-3 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#e2e8f0] dark:bg-[#1e293b] text-[#475569] dark:text-[#94a3b8]">
                  {colIssues.length}
                </span>
              </div>
            );
          }

          return (
            <div
              key={col.id}
              onDragOver={(e) => handleDragOver(e, col.id)}
              onDragLeave={(e) => handleDragLeave(e, col.id)}
              onDrop={(e) => handleDrop(e, col.id)}
              className={`flex w-80 shrink-0 flex-col rounded-xl border bg-[#f1f5f9]/50 p-3 transition-all dark:bg-[#131b2e]/40 max-h-full ${
                isOver
                  ? 'border-[#3f76ff] bg-[#3f76ff]/5 ring-2 ring-[#3f76ff]/20 dark:border-[#3f76ff]'
                  : 'border-[#e2e8f0] dark:border-[#1e293b]'
              }`}
            >
              <div className="mb-3 flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <PlaneStatusIcon columnId={col.id} className="w-4 h-4" />
                  <h3 className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc]">
                    {col.title}
                  </h3>
                  <span
                    className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-mono font-medium ${
                      isOverWip
                        ? 'bg-[#fee2e2] text-[#ef4444] dark:bg-[#450a0a] dark:text-[#f87171]'
                        : 'bg-[#e2e8f0] text-[#64748b] dark:bg-[#1e293b] dark:text-[#94a3b8]'
                    }`}
                  >
                    {colIssues.length}
                    {col.wipLimit ? `/${col.wipLimit}` : ''}
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => toggleCollapse(col.id)}
                    title="Thu gọn cột"
                    className="h-6 w-6 rounded-md flex items-center justify-center text-[#64748b] hover:bg-[#e2e8f0] hover:text-[#0f172a] dark:text-[#94a3b8] dark:hover:bg-[#1e293b] dark:hover:text-white cursor-pointer transition-colors"
                  >
                    <svg className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                  </button>

                  <button
                    onClick={() => {
                      setQuickAddingCol(col.id);
                      setQuickTitle('');
                    }}
                    title="Tạo nhanh thẻ mới"
                    className="h-6 w-6 rounded-md flex items-center justify-center text-[#64748b] hover:bg-[#e2e8f0] hover:text-[#0f172a] dark:text-[#94a3b8] dark:hover:bg-[#1e293b] dark:hover:text-white cursor-pointer transition-colors"
                  >
                    <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
                    </svg>
                  </button>

                  {columns.length > 3 && (
                    <button
                      onClick={() => deleteColumn(col.id)}
                      title="Xóa cột này"
                      className="h-6 w-6 rounded-md flex items-center justify-center text-[#64748b] hover:bg-[#fee2e2] hover:text-[#ef4444] dark:text-[#94a3b8] dark:hover:bg-[#450a0a] dark:hover:text-[#f87171] cursor-pointer transition-colors"
                    >
                      <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                      </svg>
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-1 flex-col gap-2 overflow-y-auto min-h-[300px] pr-0.5">
                {isQuickAdding && (
                  <div className="rounded-xl border border-[#3f76ff] bg-white p-3 shadow-md dark:border-[#3f76ff] dark:bg-[#131b2e] animate-fade-in">
                    <input
                      type="text"
                      autoFocus
                      placeholder="Tiêu đề thẻ mới... (Nhấn Enter để tạo)"
                      value={quickTitle}
                      onChange={(e) => setQuickTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleQuickAdd(col.id);
                        if (e.key === 'Escape') setQuickAddingCol(null);
                      }}
                      className="w-full text-xs font-medium text-[#0f172a] placeholder-[#94a3b8] focus:outline-hidden dark:text-white"
                    />
                    <div className="mt-2.5 flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setQuickAddingCol(null)}
                        className="rounded-lg px-2.5 py-1 text-[11px] font-medium text-[#64748b] hover:bg-[#f1f5f9] dark:text-[#94a3b8] dark:hover:bg-[#1e293b] cursor-pointer"
                      >
                        Hủy
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickAdd(col.id)}
                        className="rounded-lg bg-[#3f76ff] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#2b64f3] cursor-pointer"
                      >
                        Tạo thẻ
                      </button>
                    </div>
                  </div>
                )}

                {colIssues.map((issue) => (
                  <PlaneIssueCard key={issue.id} issue={issue} />
                ))}

                {colIssues.length === 0 && !isQuickAdding && (
                  <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-[#cbd5e1] py-8 text-center dark:border-[#334155]">
                    <p className="text-xs text-[#94a3b8]">Không có thẻ nào</p>
                  </div>
                )}
              </div>

              <button
                onClick={() => {
                  setQuickAddingCol(col.id);
                  setQuickTitle('');
                }}
                className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium text-[#64748b] hover:bg-[#e2e8f0]/60 hover:text-[#0f172a] dark:text-[#94a3b8] dark:hover:bg-[#1e293b] dark:hover:text-[#f8fafc] cursor-pointer transition-colors"
              >
                <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
                </svg>
                <span>Tạo thẻ mới</span>
              </button>
            </div>
          );
        })}

        <div className="w-72 shrink-0">
          {isAddingCol ? (
            <form
              onSubmit={handleAddColumn}
              className="rounded-xl border border-[#e2e8f0] bg-white p-3.5 shadow-xs dark:border-[#1e293b] dark:bg-[#131b2e]"
            >
              <input
                type="text"
                autoFocus
                value={newColTitle}
                onChange={(e) => setNewColTitle(e.target.value)}
                placeholder="Tên cột mới..."
                className="w-full rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-3 py-1.5 text-xs text-[#0f172a] focus:border-[#3f76ff] focus:outline-hidden dark:border-[#1e293b] dark:bg-[#0c111d] dark:text-white"
              />
              <div className="mt-2.5 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddingCol(false)}
                  className="rounded-lg px-2.5 py-1 text-xs text-[#64748b] hover:bg-[#f1f5f9] dark:text-[#94a3b8] dark:hover:bg-[#1e293b] cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#3f76ff] px-3 py-1 text-xs font-semibold text-white hover:bg-[#2b64f3] cursor-pointer"
                >
                  Thêm cột
                </button>
              </div>
            </form>
          ) : (
            <button
              onClick={() => setIsAddingCol(true)}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#cbd5e1] bg-transparent py-3 text-xs font-medium text-[#64748b] hover:border-[#3f76ff] hover:text-[#3f76ff] dark:border-[#334155] dark:text-[#94a3b8] dark:hover:border-[#3f76ff] cursor-pointer transition-colors"
            >
              <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
              </svg>
              <span>Thêm cột</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
