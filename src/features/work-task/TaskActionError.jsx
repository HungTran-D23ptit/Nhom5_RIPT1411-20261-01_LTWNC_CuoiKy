import { errorCode, errorStatus, kanbanErrorMessage } from 'src/features/kanban/errors';
import { isUnconfirmedTaskWrite } from './taskActionErrors';

const blockerMessages = {
  DEPENDENT_TASKS: (count) => `Có ${count} công việc phụ thuộc.`,
  REQUIREMENTS: (count) => `Có ${count} tham chiếu yêu cầu.`,
  EVIDENCE: (count) => `Có ${count} minh chứng liên quan.`,
  TASK_RESULTS: (count) => `Có ${count} kết quả công việc đã nộp.`,
  REPORTS: (count) => `Công việc có trong ${count} báo cáo.`,
};

function RelatedTasks({ ids, projectId, issues = [] }) {
  if (!Array.isArray(ids) || !ids.length) return null;
  const tasks = new Map(issues.map((task) => [task.id, task]));
  return <ul className="list-disc space-y-1 pl-5">
    {[...new Set(ids)].map((id) => {
      const task = tasks.get(id);
      const label = [task?.code ?? task?.key, task?.title].filter(Boolean).join(' · ');
      const href = `/projects/${encodeURIComponent(projectId)}/kanban?${new URLSearchParams({ task: id })}`;
      return <li key={id}><a href={href} target="_blank" rel="noreferrer" className="break-all underline">{label || id}</a></li>;
    })}
  </ul>;
}

export function TaskActionError({ error, projectId, issues, unconfirmed = false }) {
  if (!error) return null;
  const code = errorCode(error);
  const detail = error.detail ?? error;
  const related = { projectId, issues };
  let content;
  if (code === 'TASK_DELETE_BLOCKED') {
    content = <>
      <p>Không thể xóa công việc vì còn liên kết.</p>
      {Array.isArray(detail.blockers) && <ul className="list-disc space-y-1 pl-5">
        {detail.blockers.map(({ type, count, taskIds }, index) => <li key={`${type}:${index}`}>
          {Object.hasOwn(blockerMessages, type) ? blockerMessages[type](count) : `Ràng buộc liên quan (${count ?? 'chưa rõ số lượng'}).`}
          <RelatedTasks ids={taskIds} {...related} />
        </li>)}
      </ul>}
    </>;
  } else if (code === 'TASK_REOPEN_BLOCKED') {
    const { blockedByTaskIds, completedDependentTaskIds } = detail;
    content = <>
      {blockedByTaskIds?.length > 0 && <>
        <p>Hãy xử lý các tiền đề chưa hoàn thành trước khi mở lại.</p>
        <RelatedTasks ids={blockedByTaskIds} {...related} />
      </>}
      {completedDependentTaskIds?.length > 0 && <>
        <p>Hãy mở lại các công việc phụ thuộc đã hoàn thành, bắt đầu từ cuối chuỗi phụ thuộc.</p>
        <RelatedTasks ids={completedDependentTaskIds} {...related} />
      </>}
      {!blockedByTaskIds?.length && !completedDependentTaskIds?.length && <p>Chỉ công việc đã hoàn thành mới có thể mở lại.</p>}
    </>;
  } else if (errorStatus(error) === 404) {
    content = <p>Không tìm thấy công việc trong dự án này.</p>;
  } else if (unconfirmed && isUnconfirmedTaskWrite(error)) {
    content = <p>Chưa xác nhận được kết quả. Hãy tải lại công việc trước khi thử lại.</p>;
  } else {
    content = <p>{kanbanErrorMessage(error)}</p>;
  }
  return <div role="alert" className="space-y-1 rounded-md bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950/50 dark:text-rose-200">{content}</div>;
}
