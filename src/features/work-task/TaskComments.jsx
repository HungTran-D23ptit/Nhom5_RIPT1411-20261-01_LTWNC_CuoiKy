import { useEffect, useId, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  createProjectTaskCommentApi, deleteProjectTaskCommentApi, getProjectTaskCommentsApi, updateProjectTaskCommentApi,
} from 'api/board.api';
import PlaneAvatar from 'app/pages/projects/components/PlaneAvatar';
import { errorCode, errorStatus, kanbanErrorMessage } from 'src/features/kanban/errors';
import { unwrapData } from 'src/features/shared/types/api';
import { taskDateTime } from './taskFields';
import { buttonClass, inputClass, primaryClass } from './TaskDependencies';
import { readTaskFeedPage, useTaskFeed } from './useTaskFeed';

const errorClass = 'text-xs text-rose-600 dark:text-rose-400';
const mutedClass = 'text-xs text-slate-500 dark:text-slate-400';
const commentError = (content) => {
  if (!content) return 'Nhập nội dung bình luận.';
  return Array.from(content).length > 4000 ? 'Bình luận tối đa 4.000 ký tự.' : '';
};

const writeOutcomeUnknown = (status) => !status || status === 408 || status >= 500;
const replaceComment = (items, updated) => items.map((item) => item.id === updated.id ? updated : item);

async function findCurrentComment(projectId, taskId, commentId, signal) {
  let page = 1;
  while (!signal.aborted) {
    const { items, meta } = await readTaskFeedPage(getProjectTaskCommentsApi, projectId, taskId, page, 100, signal);
    const comment = items.find((item) => item.id === commentId);
    if (comment || !(meta.hasNextPage ?? page < meta.totalPages)) return comment;
    page += 1;
  }
}

export function TaskComments({ projectId, taskId, user, members, canWrite, busy, draft, onDraftChange, onAccessChanged, onTaskMissing }) {
  const feed = useTaskFeed(getProjectTaskCommentsApi, projectId, taskId, 'id');
  const [createError, setCreateError] = useState('');
  const [needsListCheck, setNeedsListCheck] = useState(false);
  const [action, setAction] = useState(null);
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState('');
  const operation = useRef(null);
  const draftId = useId();
  const editId = useId();
  const memberMap = new Map(members.map((member) => [member.id, member]));
  const names = new Map(members.map(({ id, name }) => [id, name]));
  const listStatus = errorStatus(feed.error);
  const canComment = canWrite && ![401, 403, 404].includes(listStatus);
  const writeDisabled = busy || feed.loading || Boolean(pending);

  useEffect(() => () => operation.current?.abort(), []);
  useEffect(() => {
    if (listStatus !== 404) return;
    const controller = new AbortController();
    void onTaskMissing(controller.signal);
    return () => controller.abort();
  }, [listStatus, onTaskMissing]);

  async function run(kind, work) {
    if (!canComment || writeDisabled || operation.current) return;
    const controller = new AbortController();
    operation.current = controller;
    setNotice('');
    setPending(kind);
    try {
      await work(controller.signal);
    } finally {
      if (!controller.signal.aborted) {
        operation.current = null;
        setPending('');
      }
    }
  }

  function handleAccessError(status) {
    if (status === 403) {
      onAccessChanged();
      setNotice('Bạn không có quyền thay đổi bình luận này.');
    }
    if ([401, 403, 404].includes(status)) feed.refresh();
  }

  function publish(event) {
    event.preventDefault();
    if (needsListCheck && feed.error) return;
    const content = draft.trim();
    const invalid = commentError(content);
    setCreateError(invalid);
    if (invalid) return;

    void run('create', async (signal) => {
      setNeedsListCheck(false);
      try {
        const { data } = await createProjectTaskCommentApi(projectId, taskId, { content }, { signal });
        if (signal.aborted) return;
        const created = unwrapData(data);
        onDraftChange('');
        toast.success('Đã đăng bình luận');
        feed.refresh((items) => [created, ...items.filter(({ id }) => id !== created.id)]);
      } catch (error) {
        if (signal.aborted) return;
        const status = errorStatus(error);
        if (writeOutcomeUnknown(status)) {
          const msg = 'Chưa xác nhận được bình luận đã gửi. Kiểm tra danh sách sau khi tải lại trước khi gửi lại.';
          setCreateError(msg);
          toast.error(msg);
          setNeedsListCheck(true);
          feed.refresh();
        } else {
          const msg = kanbanErrorMessage(error, 'Bạn không có quyền đăng bình luận.');
          setCreateError(msg);
          toast.error(msg);
          handleAccessError(status);
        }
      }
    });
  }

  function missingComment(commentId) {
    setAction(null);
    setNotice('Bình luận không còn trên công việc này.');
    feed.refresh((items) => items.filter(({ id }) => id !== commentId));
  }

  async function checkCurrent(target, signal) {
    try {
      const latest = await findCurrentComment(projectId, taskId, target.comment.id, signal);
      if (signal.aborted) return;
      if (!latest) {
        missingComment(target.comment.id);
        return;
      }
      feed.updateItems((items) => replaceComment(items, latest));
      setAction({ ...target, comment: latest, checking: false, showCurrent: true,
        error: 'Kiểm tra nội dung hiện tại rồi xác nhận lại nếu bạn vẫn muốn thực hiện thao tác.' });
    } catch (error) {
      if (signal.aborted) return;
      const status = errorStatus(error);
      if (status === 404) missingComment(target.comment.id);
      else {
        setAction({ ...target, checking: true, error: kanbanErrorMessage(error, 'Bạn không có quyền xem bình luận.') });
        handleAccessError(status);
      }
    }
  }

  function submitChange(event) {
    event.preventDefault();
    if (!action || action.comment.authorId !== user.id || action.checking) return;
    const { kind, comment } = action;
    const content = action.draft.trim();
    const invalid = kind === 'edit' && commentError(content);
    if (invalid) {
      setAction({ ...action, error: invalid });
      return;
    }

    void run(kind, async (signal) => {
      try {
        if (kind === 'edit') {
          const { data } = await updateProjectTaskCommentApi(projectId, taskId, comment.id, { content, version: comment.version }, { signal });
          if (signal.aborted) return;
          const updated = unwrapData(data);
          feed.refresh((items) => replaceComment(items, updated));
          setNotice('Đã cập nhật bình luận.');
          toast.success('Đã cập nhật bình luận');
        } else {
          const { status } = await deleteProjectTaskCommentApi(projectId, taskId, comment.id, comment.version, { signal });
          if (signal.aborted) return;
          if (status !== 204) throw new Error('Unexpected comment deletion response');
          feed.refresh((items) => items.filter(({ id }) => id !== comment.id));
          setNotice('Đã xóa bình luận.');
          toast.success('Đã xóa bình luận');
        }
        setAction(null);
      } catch (error) {
        if (signal.aborted) return;
        const status = errorStatus(error);
        if (status === 409 || errorCode(error) === 'COMMENT_VERSION_CONFLICT' || writeOutcomeUnknown(status)) {
          setAction({ ...action, checking: true, error: 'Đang đối chiếu bình luận với máy chủ…' });
          await checkCurrent(action, signal);
        } else if (status === 404) {
          missingComment(comment.id);
        } else {
          const msg = kanbanErrorMessage(error, 'Bạn không có quyền thay đổi bình luận này.');
          setAction({ ...action, error: msg });
          toast.error(msg);
          handleAccessError(status);
        }
      }
    });
  }

  return <section aria-label="Bình luận công việc" className="space-y-3.5">
    {canComment && <form aria-label="Đăng bình luận" className="space-y-2 rounded-xl border border-slate-200/80 bg-slate-50/50 p-3 dark:border-slate-800 dark:bg-slate-900/40" onSubmit={publish}>
      <label className="block text-xs font-medium text-slate-600 dark:text-slate-300" htmlFor={draftId}>Viết bình luận</label>
      <textarea id={draftId} className={inputClass} rows={2} placeholder="Nhập nội dung trao đổi..." value={draft} disabled={writeDisabled}
        onChange={(event) => { onDraftChange(event.target.value); setCreateError(''); }} />
      {createError && <p role="alert" className={errorClass}>{createError}</p>}
      <div className="flex justify-end">
        <button type="submit" className={primaryClass} disabled={writeDisabled || Boolean(needsListCheck && feed.error) || !draft.trim()}>
          {pending === 'create' ? 'Đang gửi…' : 'Gửi'}
        </button>
      </div>
    </form>}

    {notice && <p role="status" className={mutedClass}>{notice}</p>}
    {feed.items.length > 0 && <ul className="space-y-2.5">
      {feed.items.map((item) => {
        const member = memberMap.get(item.authorId);
        const author = names.get(item.authorId) || (item.authorId === user.id ? user.name : '') || item.authorId;
        const ownComment = canComment && item.authorId === user.id;
        const activeAction = ownComment && action?.comment.id === item.id ? action : null;
        const edited = Date.parse(item.updatedAt) > Date.parse(item.createdAt);
        return <li key={item.id} className="space-y-2 rounded-xl border border-slate-200/80 bg-white p-3 text-sm dark:border-slate-800 dark:bg-slate-900/60">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span aria-hidden="true"><PlaneAvatar name={author} avatar={member?.avatar} size="w-5 h-5" textSize="text-[9px]" /></span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">{author}</span>
              <time dateTime={item.createdAt}>{taskDateTime(item.createdAt)}</time>
              {edited && <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">Đã chỉnh sửa</span>}
            </div>
            {ownComment && !activeAction && <div className="flex gap-1.5">
              <button type="button" className={`${buttonClass} px-2 py-1 text-[11px]`} aria-label={`Sửa bình luận của ${author}`} disabled={writeDisabled}
                onClick={() => setAction({ kind: 'edit', comment: item, draft: item.content })}>Sửa</button>
              <button type="button" className={`${buttonClass} px-2 py-1 text-[11px] text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-500/10`} aria-label={`Xóa bình luận của ${author}`} disabled={writeDisabled}
                onClick={() => setAction({ kind: 'delete', comment: item, draft: '' })}>Xóa</button>
            </div>}
          </div>
          {!activeAction && <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-700 dark:text-slate-200">{item.content}</p>}
          {activeAction && <form aria-label={activeAction.kind === 'edit' ? 'Sửa bình luận' : 'Xóa bình luận'}
            className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 dark:border-slate-700 dark:bg-slate-900" onSubmit={submitChange}>
            {activeAction.kind === 'edit' ? <>
              {activeAction.showCurrent && <p className="whitespace-pre-wrap break-words text-xs text-amber-800 dark:text-amber-200">Nội dung hiện tại · {activeAction.comment.content}</p>}
              <label htmlFor={editId} className="block text-xs font-medium text-slate-600 dark:text-slate-300">Sửa nội dung bình luận</label>
              <textarea id={editId} className={inputClass} rows={3} value={activeAction.draft} disabled={busy || Boolean(pending)}
                onChange={(event) => setAction({ ...activeAction, draft: event.target.value })} />
            </> : <>
              <p className="text-xs font-medium text-rose-700 dark:text-rose-300">Xóa bình luận này?</p>
              <blockquote className="line-clamp-3 whitespace-pre-wrap break-words rounded border-l-2 border-slate-300 pl-2.5 text-xs text-slate-600 dark:border-slate-600 dark:text-slate-300">{activeAction.comment.content}</blockquote>
            </>}
            {activeAction.error && <p role={pending === activeAction.kind ? 'status' : 'alert'} className={errorClass}>{activeAction.error}</p>}
            <div className="flex flex-wrap gap-2">
              {activeAction.checking ? <button type="button" className={buttonClass} disabled={writeDisabled}
                onClick={() => void run('check', (signal) => checkCurrent(activeAction, signal))}>Tải phiên bản mới</button> :
                <button type="submit" className={activeAction.kind === 'edit' ? primaryClass : `${buttonClass} border-rose-300 bg-rose-600 text-white hover:bg-rose-700 dark:border-rose-600`} disabled={writeDisabled}>
                  {pending === activeAction.kind ? 'Đang lưu…' : activeAction.kind === 'edit' ? 'Lưu' : 'Xác nhận xóa'}
                </button>}
              <button type="button" className={buttonClass} disabled={Boolean(pending)} onClick={() => setAction(null)}>Hủy</button>
            </div>
          </form>}
        </li>;
      })}
    </ul>}
    {feed.loading && <p role="status" className={mutedClass}>Đang tải bình luận…</p>}
    {feed.error && <div role="alert" className={errorClass}>
      {kanbanErrorMessage(feed.error, 'Bạn không có quyền xem bình luận.')}{' '}
      <button type="button" className="underline" disabled={Boolean(pending)} onClick={feed.retry}>Thử lại</button>
    </div>}
    {!feed.loading && !feed.error && feed.items.length === 0 && <p className={mutedClass}>Chưa có bình luận.</p>}
    {feed.hasMore && <button type="button" className={buttonClass} disabled={Boolean(pending)} onClick={feed.loadMore}>Tải thêm bình luận</button>}
  </section>;
}
