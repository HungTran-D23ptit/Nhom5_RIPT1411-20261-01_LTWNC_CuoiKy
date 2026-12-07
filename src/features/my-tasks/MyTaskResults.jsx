import { Link } from 'react-router';
import { PlaneStatusIcon } from 'app/pages/projects/components/PlaneStatusIcon';
import { STATUS_GROUPS, taskCalendarDay } from 'src/features/kanban/constants';

export function MyTaskStats({ stats }) {
  const entries = [
    ['Tổng số việc', stats.totalTasks], ['Cần làm', stats.tasksByStatus.todo],
    ['Đang làm', stats.tasksByStatus.inProgress], ['Chờ duyệt', stats.tasksByStatus.review],
    ['Hoàn thành', stats.tasksByStatus.done], ['Quá hạn', stats.overdueTasks],
    ['Tỷ lệ hoàn thành', `${Math.round(stats.completionRate)}%`],
  ];
  return <dl className="divide-y divide-slate-100 sm:divide-y-0 rounded-xl border border-slate-200 bg-white grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 dark:border-slate-800 dark:divide-slate-800 dark:bg-[#131b2e]">
    {entries.map(([name, value]) => <div key={name} className="px-4 py-3">
      <dt className="text-xs font-medium text-slate-600 dark:text-slate-300">{name}</dt>
      <dd className="mt-1 text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">{value}</dd>
    </div>)}
  </dl>;
}

export function MyTaskTable({ items, projects, showProject, labelsForProject, taskLink }) {
  return <div className="overflow-x-auto">
    <table className="w-full min-w-[35rem] text-left text-sm">
      <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600 dark:border-slate-800 dark:bg-[#0c111d] dark:text-slate-300">
        <tr>
          <th scope="col" className="px-4 py-3">Công việc</th>
          {showProject && <th scope="col" className="px-4 py-3">Dự án</th>}
          <th scope="col" className="px-4 py-3">Trạng thái</th>
          <th scope="col" className="px-4 py-3">Nhãn</th>
          <th scope="col" className="px-4 py-3">Hạn chót</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
        {items.map((task) => {
          const labels = labelsForProject(task.projectId);
          const project = projects.get(task.projectId);
          const date = task.dueDate && taskCalendarDay(task.dueDate);
          return <tr key={JSON.stringify([task.projectId, task.id])} className="hover:bg-slate-50 dark:hover:bg-slate-900/50">
            <th scope="row" className="px-4 py-3 font-medium">
              <Link to={taskLink(task)} state={{ fromMyTasks: true }} className="inline-flex flex-wrap items-baseline gap-x-2 gap-y-0.5 hover:text-blue-700 hover:underline dark:hover:text-blue-300">
                {task.code && <span className="font-mono text-xs text-slate-500 dark:text-slate-400">{task.code}</span>}
                <span>{task.title || 'Công việc chưa có tên'}</span>
              </Link>
            </th>
            {showProject && <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{project?.name ?? task.projectId}</td>}
            <td className="px-4 py-3">
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap"><PlaneStatusIcon stateGroup={task.status} />{STATUS_GROUPS[task.status]?.label ?? task.status}</span>
            </td>
            <td className="px-4 py-3">
              <div className="flex flex-wrap gap-1">
                {task.labelIds?.map((id) => {
                  const item = labels?.items?.find((label) => label.id === id);
                  return <span key={id} className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2 py-0.5 text-xs dark:bg-slate-800">
                    <span className="size-1.5 rounded-full" style={{ backgroundColor: item?.color ?? '#64748b' }} />
                    {item?.name ?? 'Nhãn chưa xác định'}
                  </span>;
                })}
              </div>
            </td>
            <td className="whitespace-nowrap px-4 py-3 text-slate-600 dark:text-slate-300">
              {date ? <time dateTime={date}>{date.split('-').reverse().join('/')}</time> : 'Chưa có hạn'}
              {task.isOverdue && <span className="ml-2 inline-block rounded bg-red-50 px-1.5 py-0.5 text-xs font-medium text-red-700 dark:bg-red-950 dark:text-red-300">Quá hạn</span>}
            </td>
          </tr>;
        })}
      </tbody>
    </table>
  </div>;
}
