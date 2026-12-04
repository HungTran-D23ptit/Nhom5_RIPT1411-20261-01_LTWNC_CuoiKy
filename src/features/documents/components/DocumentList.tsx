import { DocumentIcon } from '@heroicons/react/24/outline';
import { memo } from 'react';
import type { ProjectDocument } from '../types';
import { useDocumentsProject } from '../context';
import { documentCode, formatBytes, formatDateTime, mimeLabel } from '../utils';

export interface DocumentListProps {
  items: ProjectDocument[];
  onOpen: (id: string) => void;
}

function DocumentListImpl({ items, onOpen }: DocumentListProps) {
  const { userLabel } = useDocumentsProject();

  return (
    <>
      <div className="hidden overflow-x-auto rounded-lg border border-slate-200 md:block dark:border-slate-800">
        <table className="min-w-full text-left text-xs">
          <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500 dark:bg-[#0b1220]">
            <tr>
              <th className="px-3 py-2 font-semibold">Mã</th>
              <th className="px-3 py-2 font-semibold">Tiêu đề</th>
              <th className="px-3 py-2 font-semibold">Loại</th>
              <th className="px-3 py-2 font-semibold">Thẻ</th>
              <th className="px-3 py-2 font-semibold">Dung lượng</th>
              <th className="px-3 py-2 font-semibold">Người tải</th>
              <th className="px-3 py-2 font-semibold">Thời gian</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {items.map((doc) => (
              <tr
                key={doc.id}
                onClick={() => onOpen(doc.id)}
                className="cursor-pointer hover:bg-slate-50 dark:hover:bg-[#131b2e]"
              >
                <td className="whitespace-nowrap px-3 py-2 font-mono text-[11px] text-slate-500">
                  {documentCode(doc.id)}
                </td>
                <td className="max-w-[320px] px-3 py-2">
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      onOpen(doc.id);
                    }}
                    className="flex items-center gap-1.5 text-left font-medium text-slate-800 hover:text-indigo-600 dark:text-slate-100"
                  >
                    <DocumentIcon className="h-4 w-4 shrink-0 text-slate-400" />
                    <span className="truncate">{doc.title}</span>
                    {doc.version > 1 && <span className="text-[10px] text-slate-400">v{doc.version}</span>}
                  </button>
                  <span className="block truncate text-[10px] text-slate-400">{doc.originalName}</span>
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-slate-600 dark:text-slate-300">
                  {mimeLabel(doc.mimeType)}
                </td>
                <td className="max-w-[180px] px-3 py-2">
                  {doc.tags.length > 0 ? (
                    <span className="flex flex-wrap gap-1">
                      {doc.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                        >
                          {tag}
                        </span>
                      ))}
                    </span>
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-slate-600 dark:text-slate-300">
                  {formatBytes(doc.sizeBytes)}
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-slate-600 dark:text-slate-300">
                  {userLabel(doc.uploadedBy)}
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-slate-500">{formatDateTime(doc.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="space-y-2 md:hidden">
        {items.map((doc) => (
          <li key={doc.id}>
            <button
              type="button"
              onClick={() => onOpen(doc.id)}
              className="w-full rounded-lg border border-slate-200 p-3 text-left dark:border-slate-800"
            >
              <div className="flex items-start gap-1.5 text-sm font-medium text-slate-800 dark:text-slate-100">
                <DocumentIcon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <span className="truncate">{doc.title}</span>
              </div>
              <div className="mt-1 flex flex-wrap gap-x-3 text-[11px] text-slate-500">
                <span className="font-mono">{documentCode(doc.id)}</span>
                <span>{mimeLabel(doc.mimeType)}</span>
                <span>{formatBytes(doc.sizeBytes)}</span>
                <span>{userLabel(doc.uploadedBy)}</span>
                <span>{formatDateTime(doc.createdAt)}</span>
                <span>{doc.tags.length > 0 ? doc.tags.join(', ') : 'Chưa có thẻ'}</span>
              </div>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

export const DocumentList = memo(DocumentListImpl);
