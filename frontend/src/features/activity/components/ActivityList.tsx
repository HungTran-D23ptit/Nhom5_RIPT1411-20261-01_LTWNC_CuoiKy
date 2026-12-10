import { memo } from 'react';
import type { Activity } from '../types';
import { ENTITY_TYPE_LABELS, actionChipStyle, actionLabel, actorDisplay, formatDateTime, humanizeActivitySummary } from '../utils';

export interface ActivityListProps {
  items: Activity[];
  compact?: boolean;
}

function ActivityListImpl({ items, compact = false }: ActivityListProps) {
  if (compact) {
    return (
      <ul className="space-y-2.5" aria-label="Nhật ký hoạt động">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5 text-xs last:border-0 dark:border-slate-800"
          >
            <div className="min-w-0">
              <span className="font-semibold text-slate-800 dark:text-slate-100">{actorDisplay(item)}</span>{' '}
              <span className="rounded px-1 py-0.5 font-medium" style={actionChipStyle(item.action)}>
                {actionLabel(item.action)}
              </span>
              <p className="mt-0.5 truncate text-slate-600 dark:text-slate-300">{humanizeActivitySummary(item.summary)}</p>
            </div>
            <time className="shrink-0 text-[10px] text-slate-400" dateTime={item.occurredAt}>
              {formatDateTime(item.occurredAt)}
            </time>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <>
      <div className="hidden overflow-x-auto rounded-lg border border-slate-200 md:block dark:border-slate-800">
        <table className="min-w-full text-left text-xs">
          <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500 dark:bg-[#0b1220]">
            <tr>
              <th className="px-3 py-2 font-semibold">Thời gian</th>
              <th className="px-3 py-2 font-semibold">Người thực hiện</th>
              <th className="px-3 py-2 font-semibold">Hành động</th>
              <th className="px-3 py-2 font-semibold">Đối tượng</th>
              <th className="px-3 py-2 font-semibold">Tóm tắt</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {items.map((item) => (
              <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-[#131b2e]">
                <td className="whitespace-nowrap px-3 py-2 text-slate-500">{formatDateTime(item.occurredAt)}</td>
                <td className="whitespace-nowrap px-3 py-2 text-slate-700 dark:text-slate-200">{actorDisplay(item)}</td>
                <td className="whitespace-nowrap px-3 py-2">
                  <span className="rounded px-1.5 py-0.5 text-[11px] font-medium" style={actionChipStyle(item.action)}>
                    {actionLabel(item.action)}
                  </span>
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-slate-600 dark:text-slate-300">
                  {ENTITY_TYPE_LABELS[item.entityType] ?? item.entityType}
                  <span className="ml-1 font-mono text-[10px] text-slate-400">#{item.entityId.slice(-6)}</span>
                </td>
                <td className="max-w-[360px] truncate px-3 py-2 text-slate-700 dark:text-slate-200">{humanizeActivitySummary(item.summary)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="space-y-2 md:hidden" aria-label="Nhật ký hoạt động">
        {items.map((item) => (
          <li key={item.id} className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
            <div className="flex items-start justify-between gap-2">
              <span className="text-sm font-medium text-slate-800 dark:text-slate-100">{actorDisplay(item)}</span>
              <time className="text-[11px] text-slate-400" dateTime={item.occurredAt}>
                {formatDateTime(item.occurredAt)}
              </time>
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              <span className="rounded px-1.5 py-0.5 font-medium" style={actionChipStyle(item.action)}>{actionLabel(item.action)}</span>
              {' · '}
              {humanizeActivitySummary(item.summary)}
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}

export const ActivityList = memo(ActivityListImpl);
