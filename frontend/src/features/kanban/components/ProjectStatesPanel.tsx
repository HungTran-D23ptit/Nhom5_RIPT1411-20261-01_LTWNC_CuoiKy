import { useId, useState, type FormEvent } from 'react';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  PencilSquareIcon,
  PlusIcon,
  TrashIcon,
  ViewColumnsIcon,
} from '@heroicons/react/20/solid';
import { toast } from 'sonner';
import { PlaneStatusIcon } from 'app/pages/projects/components/PlaneStatusIcon';
import { PROJECT_PERMISSION } from 'constants/projectPermissions';
import { MAX_COLUMNS, MAX_COLUMN_NAME_LENGTH, STATUS_GROUPS } from '../constants';
import { kanbanErrorMessage } from '../errors';
import type { BoardColumn, StatusGroup } from '../types';
import type { deleteColumnWithMove } from '../deleteColumnFlow';
import { ColumnNameEditor } from './ColumnNameEditor';
import { DeleteColumnDialog } from './DeleteColumnDialog';
import { iconButton, keepGroupMessage, validateColumnName } from './columnControls';

interface ColumnMetaEntry {
  taskCount?: number;
}

interface ProjectContextLike {
  columns: BoardColumn[];
  columnMeta?: Record<string, ColumnMetaEntry>;
  boardStatus?: string;
  boardError?: unknown;
  isManagingColumns?: boolean;
  isPlacingTask?: boolean;
  isRefreshing?: boolean;
  canManageColumns?: boolean;
  isProjectClosed?: boolean;
  hasProjectPermission?: (permission: string) => boolean;
  refreshBoard?: () => Promise<unknown> | void;
  createColumn: (name: string, statusGroup: StatusGroup) => Promise<unknown>;
  renameColumn: (id: string, name: string) => Promise<unknown>;
  reorderColumns: (ids: string[]) => Promise<unknown>;
  deleteColumnWithMove: (
    id: string,
    targetId: string | undefined,
    onProgress: (completed: number, total: number) => void,
  ) => ReturnType<typeof deleteColumnWithMove>;
}

interface Props {
  project: ProjectContextLike;
  onOpenKanban: () => void;
}

const STAGE_ORDER: StatusGroup[] = ['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE'];

const STAGE_META: Record<StatusGroup, { description: string; placeholder: string }> = {
  TODO: {
    description: 'Công việc mới tạo hoặc chưa bắt đầu thực hiện.',
    placeholder: 'Ví dụ: Backlog, Ready...',
  },
  IN_PROGRESS: {
    description: 'Công việc đang được xử lý, tính vào khối lượng đang làm.',
    placeholder: 'Ví dụ: Doing, Testing, Blocked...',
  },
  REVIEW: {
    description: 'Công việc đã nộp kết quả và đang chờ Chủ dự án duyệt.',
    placeholder: 'Ví dụ: Code Review, QA Review...',
  },
  DONE: {
    description: 'Công việc đã hoàn tất, tính vào tiến độ và gỡ chặn phụ thuộc.',
    placeholder: 'Ví dụ: Deployed, Released...',
  },
};

function swapIds(ids: string[], firstId: string, secondId: string): string[] {
  const firstIndex = ids.indexOf(firstId);
  const secondIndex = ids.indexOf(secondId);
  if (firstIndex < 0 || secondIndex < 0) return ids;
  const next = [...ids];
  [next[firstIndex], next[secondIndex]] = [next[secondIndex], next[firstIndex]];
  return next;
}

export function ProjectStatesPanel({ project, onOpenKanban }: Props) {
  const {
    columns = [],
    columnMeta = {},
    boardStatus = 'success',
    boardError,
    isManagingColumns = false,
    isPlacingTask = false,
    isRefreshing = false,
    canManageColumns = false,
    isProjectClosed = false,
    hasProjectPermission,
    refreshBoard,
    createColumn,
    renameColumn,
    reorderColumns,
    deleteColumnWithMove: onDeleteColumn,
  } = project;

  const headingId = useId();
  const [addingGroup, setAddingGroup] = useState<StatusGroup | null>(null);
  const [name, setName] = useState('');
  const [addError, setAddError] = useState('');
  const [savingAdd, setSavingAdd] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [reordering, setReordering] = useState(false);

  const hasManagePerm = typeof hasProjectPermission === 'function'
    ? hasProjectPermission(PROJECT_PERMISSION.KANBAN_MANAGE)
    : true;
  const canEdit = Boolean(canManageColumns && hasManagePerm && !isProjectClosed);
  const controlsDisabled = isManagingColumns || isPlacingTask || isRefreshing || reordering || boardStatus !== 'success';

  const validation = columns.length >= MAX_COLUMNS
    ? `Bảng đã đạt tối đa ${MAX_COLUMNS} trạng thái.`
    : validateColumnName(columns, name);
  const addMessage = addError || (name || columns.length >= MAX_COLUMNS ? validation : '');
  const columnToDelete = columns.find((col) => col.id === deletingId) ?? null;

  const openAddForGroup = (group: StatusGroup) => {
    setAddingGroup(group);
    setName('');
    setAddError('');
    setEditingId(null);
  };

  const resetAdd = () => {
    setAddingGroup(null);
    setName('');
    setAddError('');
    setSavingAdd(false);
  };

  const handleAddSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!addingGroup || !canEdit || savingAdd || controlsDisabled || validation) return;
    setSavingAdd(true);
    setAddError('');
    try {
      await createColumn(name.trim(), addingGroup);
      toast.success('Đã thêm trạng thái mới');
      resetAdd();
    } catch (err) {
      const msg = kanbanErrorMessage(err);
      setAddError(msg);
      toast.error(msg);
      setSavingAdd(false);
    }
  };

  const handleMoveWithinGroup = async (groupColumns: BoardColumn[], index: number, direction: -1 | 1) => {
    if (!canEdit || controlsDisabled) return;
    const current = groupColumns[index];
    const target = groupColumns[index + direction];
    if (!current || !target) return;
    setReordering(true);
    try {
      await reorderColumns(swapIds(columns.map((col) => col.id), current.id, target.id));
    } catch (err) {
      toast.error(kanbanErrorMessage(err));
    } finally {
      setReordering(false);
    }
  };

  return (
    <section
      aria-labelledby={headingId}
      className="space-y-5 rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-2xs sm:p-6 dark:border-[#1e293b] dark:bg-[#0c111d]"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h3 id={headingId} className="text-sm font-bold text-[#0f172a] dark:text-[#f8fafc]">
            Luồng trạng thái công việc
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Mỗi trạng thái tương ứng một cột trên bảng Kanban. Thêm trạng thái trực tiếp vào giai đoạn phù hợp; mỗi giai đoạn cần giữ tối thiểu 1 trạng thái.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenKanban}
          className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <ViewColumnsIcon className="size-3.5 text-slate-400" aria-hidden="true" />
          Mở bảng Kanban
        </button>
      </div>

      {boardStatus === 'loading' || boardStatus === 'idle' ? (
        <p role="status" className="py-6 text-center text-xs text-slate-500">
          Đang tải danh sách trạng thái…
        </p>
      ) : boardStatus === 'error' && columns.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-rose-200 bg-rose-50/50 p-5 text-center dark:border-rose-500/30 dark:bg-rose-500/10">
          <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">
            {kanbanErrorMessage(boardError, 'Không tải được danh sách trạng thái.')}
          </p>
          {refreshBoard && (
            <button
              type="button"
              onClick={() => void refreshBoard()}
              className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              Thử lại
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {STAGE_ORDER.map((stageKey) => {
            const stageColumns = columns.filter((col) => col.statusGroup === stageKey);
            const isAddingHere = canEdit && addingGroup === stageKey;
            const stage = STATUS_GROUPS[stageKey];
            const meta = STAGE_META[stageKey];

            return (
              <div
                key={stageKey}
                className="overflow-hidden rounded-xl border border-slate-200/80 dark:border-slate-800"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-slate-50/80 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900/50">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <PlaneStatusIcon stateGroup={stageKey} className="size-4 shrink-0" />
                      <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100">{stage.label}</h4>
                      <span className="rounded-md bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-500 ring-1 ring-slate-200/80 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700">
                        {stageColumns.length}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{meta.description}</p>
                  </div>
                  {canEdit && !isAddingHere && (
                    <button
                      type="button"
                      disabled={controlsDisabled || columns.length >= MAX_COLUMNS}
                      onClick={() => openAddForGroup(stageKey)}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50/60 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-blue-500/40 dark:hover:bg-blue-500/10 dark:hover:text-blue-300"
                    >
                      <PlusIcon className="size-3.5" aria-hidden="true" />
                      Thêm
                    </button>
                  )}
                </div>

                {isAddingHere && (
                  <form
                    onSubmit={handleAddSubmit}
                    className="space-y-2 border-b border-slate-200/80 bg-blue-50/40 px-4 py-3 dark:border-slate-800 dark:bg-blue-500/10"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative min-w-48 flex-1">
                        <input
                          autoFocus
                          required
                          aria-label={`Tên trạng thái mới cho giai đoạn ${stage.label}`}
                          maxLength={MAX_COLUMN_NAME_LENGTH}
                          placeholder={meta.placeholder}
                          value={name}
                          readOnly={savingAdd}
                          aria-invalid={Boolean(addMessage)}
                          onChange={(event) => {
                            setName(event.target.value);
                            setAddError('');
                          }}
                          onKeyDown={(event) => {
                            if (event.key === 'Escape' && !savingAdd) resetAdd();
                          }}
                          className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pr-12 pl-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-[#0f172a] dark:text-slate-100"
                        />
                        <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 tabular-nums text-[10px] text-slate-400">
                          {name.length}/{MAX_COLUMN_NAME_LENGTH}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={resetAdd}
                        disabled={savingAdd}
                        className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        Hủy
                      </button>
                      <button
                        type="submit"
                        disabled={controlsDisabled || savingAdd || Boolean(validation)}
                        className="cursor-pointer rounded-lg bg-[#2563eb] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {savingAdd ? 'Đang thêm…' : 'Thêm'}
                      </button>
                    </div>
                    {addMessage && (
                      <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                        {addMessage}
                      </p>
                    )}
                  </form>
                )}

                <ul className="divide-y divide-slate-100 bg-white dark:divide-slate-800/80 dark:bg-[#0c111d]">
                  {stageColumns.map((col, index) => {
                    const taskCount = columnMeta[col.id]?.taskCount ?? 0;
                    const canDelete = stageColumns.length > 1;
                    return (
                      <li
                        key={col.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-900/40"
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-2.5">
                          <PlaneStatusIcon columnId={col.id} stateGroup={col.statusGroup} className="size-4 shrink-0" />
                          {editingId === col.id && canEdit ? (
                            <ColumnNameEditor
                              column={col}
                              columns={columns}
                              onRename={renameColumn}
                              onClose={() => setEditingId(null)}
                              disabled={controlsDisabled}
                            />
                          ) : (
                            <div className="flex min-w-0 flex-wrap items-center gap-2">
                              <span className="truncate text-sm font-medium text-slate-800 dark:text-slate-100" title={col.title}>
                                {col.title}
                              </span>
                              <span className="shrink-0 text-xs text-slate-400 dark:text-slate-500">
                                · {taskCount} công việc
                              </span>
                            </div>
                          )}
                        </div>

                        {canEdit && editingId !== col.id && (
                          <div className="flex shrink-0 items-center gap-1">
                            {stageColumns.length > 1 && (
                              <>
                                <button
                                  type="button"
                                  aria-label={`Đưa ${col.title} lên`}
                                  title="Đưa lên"
                                  className={iconButton}
                                  disabled={controlsDisabled || index === 0}
                                  onClick={() => void handleMoveWithinGroup(stageColumns, index, -1)}
                                >
                                  <ArrowUpIcon className="size-4" />
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Đưa ${col.title} xuống`}
                                  title="Đưa xuống"
                                  className={iconButton}
                                  disabled={controlsDisabled || index === stageColumns.length - 1}
                                  onClick={() => void handleMoveWithinGroup(stageColumns, index, 1)}
                                >
                                  <ArrowDownIcon className="size-4" />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              aria-label={`Đổi tên ${col.title}`}
                              title="Đổi tên"
                              className={iconButton}
                              disabled={controlsDisabled}
                              onClick={() => {
                                resetAdd();
                                setEditingId(col.id);
                              }}
                            >
                              <PencilSquareIcon className="size-4" />
                            </button>
                            <span title={canDelete ? 'Xóa trạng thái' : keepGroupMessage}>
                              <button
                                type="button"
                                aria-label={`Xóa trạng thái ${col.title}`}
                                className={`${iconButton} text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10`}
                                disabled={controlsDisabled || !canDelete}
                                onClick={() => setDeletingId(col.id)}
                              >
                                <TrashIcon className="size-4" />
                              </button>
                            </span>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      )}

      {!canEdit && (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {isProjectClosed
            ? 'Dự án đã đóng nên luồng trạng thái đang ở chế độ chỉ xem.'
            : 'Bạn đang ở chế độ chỉ xem. Chỉ Chủ dự án hoặc vai trò có quyền quản lý Kanban mới có thể chỉnh sửa trạng thái.'}
        </p>
      )}

      {columnToDelete && (
        <DeleteColumnDialog
          key={columnToDelete.id}
          column={columnToDelete}
          columns={columns}
          taskCount={columnMeta[columnToDelete.id]?.taskCount ?? 0}
          disabled={controlsDisabled || !canEdit}
          onClose={() => setDeletingId(null)}
          onDelete={onDeleteColumn}
        />
      )}
    </section>
  );
}
