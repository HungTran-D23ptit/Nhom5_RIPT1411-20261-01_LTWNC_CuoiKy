import { DocumentIcon, LinkIcon } from '@heroicons/react/24/outline';
import { memo } from 'react';
import { useEvidenceProject } from '../context';
import type { Evidence } from '../types';
import { TYPE_LABELS, evidenceCode, formatDateTime } from '../utils';
import { EvidenceStatusBadge } from './EvidenceStatusBadge';

export interface EvidenceListProps {
  items: Evidence[];
  onOpen: (id: string) => void;
}

function TypeIcon({ evidence }: { evidence: Evidence }) {
  const Icon = evidence.type === 'FILE' ? DocumentIcon : LinkIcon;
  return <Icon className="h-4 w-4 shrink-0 text-slate-400" aria-label={TYPE_LABELS[evidence.type]} />;
}

function EvidenceListImpl({ items, onOpen }: EvidenceListProps) {
  const { taskLabel, userLabel } = useEvidenceProject();
  const creator = (id: string) => userLabel(id);

  return (
    <>
      <div className="hidden overflow-x-auto rounded-lg border border-slate-200 md:block dark:border-slate-800">
        <table className="min-w-full text-left text-xs">
          <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500 dark:bg-[#0b1220]">
            <tr>
              <th className="px-3 py-2 font-semibold">Mã</th>
              <th className="px-3 py-2 font-semibold">Tiêu đề</th>
              <th className="px-3 py-2 font-semibold">Task</th>
              <th className="px-3 py-2 font-semibold">Người nộp</th>
              <th className="px-3 py-2 font-semibold">Thời gian</th>
              <th className="px-3 py-2 font-semibold">Trạng thái</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {items.map((evidence) => (
              <tr
                key={evidence.id}
                onClick={() => onOpen(evidence.id)}
                className="cursor-pointer hover:bg-slate-50 dark:hover:bg-[#131b2e]"
              >
                <td className="whitespace-nowrap px-3 py-2 font-mono text-[11px] text-slate-500">{evidenceCode(evidence.id)}</td>
                <td className="max-w-[320px] px-3 py-2">
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      onOpen(evidence.id);
                    }}
                    className="flex items-center gap-1.5 text-left font-medium text-slate-800 hover:text-indigo-600 dark:text-slate-100"
                  >
                    <TypeIcon evidence={evidence} />
                    <span className="truncate">{evidence.title}</span>
                    {evidence.version > 1 && <span className="text-[10px] text-slate-400">v{evidence.version}</span>}
                  </button>
                  {evidence.requirementIds.length > 0 && (
                    <span className="text-[10px] text-slate-400">{evidence.requirementIds.length} yêu cầu liên kết</span>
                  )}
                </td>
                <td className="max-w-[200px] truncate px-3 py-2 text-slate-600 dark:text-slate-300">{taskLabel(evidence.taskId)}</td>
                <td className="whitespace-nowrap px-3 py-2 text-slate-600 dark:text-slate-300">{creator(evidence.createdBy)}</td>
                <td className="whitespace-nowrap px-3 py-2 text-slate-500">{formatDateTime(evidence.createdAt)}</td>
                <td className="px-3 py-2">
                  <EvidenceStatusBadge status={evidence.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="space-y-2 md:hidden">
        {items.map((evidence) => (
          <li key={evidence.id}>
            <button
              type="button"
              onClick={() => onOpen(evidence.id)}
              className="w-full rounded-lg border border-slate-200 p-3 text-left dark:border-slate-800"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="flex min-w-0 items-center gap-1.5 text-sm font-medium text-slate-800 dark:text-slate-100">
                  <TypeIcon evidence={evidence} />
                  <span className="truncate">{evidence.title}</span>
                </span>
                <EvidenceStatusBadge status={evidence.status} />
              </div>
              <div className="mt-1 flex flex-wrap gap-x-3 text-[11px] text-slate-500">
                <span className="font-mono">{evidenceCode(evidence.id)}</span>
                <span>{taskLabel(evidence.taskId)}</span>
                <span>{creator(evidence.createdBy)}</span>
                <span>{formatDateTime(evidence.createdAt)}</span>
              </div>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

export const EvidenceList = memo(EvidenceListImpl);
