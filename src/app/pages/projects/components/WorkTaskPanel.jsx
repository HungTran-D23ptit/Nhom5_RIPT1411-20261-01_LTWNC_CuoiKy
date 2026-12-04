import { useCallback, useMemo, useState } from 'react';
import { useAuthContext } from 'app/contexts/auth/context';
import BlockerSection from './work-task/BlockerSection';
import DependencySection from './work-task/DependencySection';
import ExtensionSection from './work-task/ExtensionSection';
import TimeTrackingSection from './work-task/TimeTrackingSection';
import { currentUserId } from './work-task/format';
import { BlockerIcon, CalendarIcon, ClockIcon, LinkIcon } from './work-task/icons';

const TOOLBAR = [
  { key: 'time', label: 'Bấm giờ', Icon: ClockIcon },
  { key: 'dependencies', label: 'Tiền đề', Icon: LinkIcon, adds: true },
  { key: 'blockers', label: 'Blocker', Icon: BlockerIcon, adds: true },
  { key: 'extensions', label: 'Gia hạn', Icon: CalendarIcon, adds: true },
];

/**
 * Tab "Theo dõi" trong chi tiết task (mục 40–45), bố cục theo widget của Plane:
 * thanh công cụ nhanh + các khối thu gọn (Thời gian, Phụ thuộc, Blocker, Gia hạn).
 * Gắn trong PlanePeekOverview: <WorkTaskPanel projectId={projectId} taskId={taskId} />
 *
 * Props tùy chọn: members [{ id, name }], taskOptions [{ id, title, key? }],
 * canDecideExtensions (Owner), onChanged (làm mới nhãn trên thẻ Kanban).
 */
export default function WorkTaskPanel({ projectId, taskId, members = [], taskOptions = [], canDecideExtensions = false, onChanged }) {
  const { user } = useAuthContext();
  const userId = currentUserId(user);
  const [open, setOpen] = useState({ time: true, dependencies: true, blockers: true, extensions: true });
  const [adding, setAdding] = useState(null);

  const names = useMemo(() => new Map(members.map((m) => [m.id, m.name])), [members]);
  const memberName = useCallback((id) => (!id ? '—' : id === userId ? 'Bạn' : names.get(id) || id), [names, userId]);
  const changed = useCallback(() => onChanged?.(), [onChanged]);

  const toggle = (key) => setOpen((o) => ({ ...o, [key]: !o[key] }));
  const startAdding = (key) => {
    setOpen((o) => ({ ...o, [key]: true }));
    setAdding((current) => (current === key ? null : key));
  };
  const addingProps = (key) => ({
    isOpen: open[key],
    onToggle: () => toggle(key),
    adding: adding === key,
    setAdding: (value) => setAdding(value ? key : null),
  });

  if (!projectId || !taskId) {
    return (
      <div className="rounded-lg border border-dashed border-[#e2e8f0] px-4 py-6 text-center dark:border-[#1e293b]">
        <p className="text-xs font-medium text-[#0f172a] dark:text-[#f8fafc]">Chưa có dữ liệu theo dõi</p>
        <p className="mt-1 text-xs text-[#94a3b8]">Lưu task lên hệ thống để dùng bấm giờ, phụ thuộc, blocker và gia hạn.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="inline-flex w-fit max-w-full flex-wrap gap-0.5 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-1.5 py-1 dark:border-[#1e293b] dark:bg-[#0c111d]">
        {TOOLBAR.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => (item.adds ? startAdding(item.key) : setOpen((o) => ({ ...o, time: true })))}
            className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs text-[#475569] transition-colors hover:bg-white hover:text-[#0f172a] dark:text-[#94a3b8] dark:hover:bg-[#1e293b] dark:hover:text-[#f8fafc]"
          >
            <item.Icon className="size-3.5 text-[#94a3b8]" />
            {item.label}
          </button>
        ))}
      </div>

      <div className="flex flex-col">
        <TimeTrackingSection
          projectId={projectId}
          taskId={taskId}
          userId={userId}
          memberName={memberName}
          isOpen={open.time}
          onToggle={() => toggle('time')}
          onChanged={changed}
        />
        <DependencySection projectId={projectId} taskId={taskId} taskOptions={taskOptions} onChanged={changed} {...addingProps('dependencies')} />
        <BlockerSection projectId={projectId} taskId={taskId} memberName={memberName} onChanged={changed} {...addingProps('blockers')} />
        <ExtensionSection
          projectId={projectId}
          taskId={taskId}
          userId={userId}
          canDecide={canDecideExtensions}
          memberName={memberName}
          onChanged={changed}
          {...addingProps('extensions')}
        />
      </div>
    </div>
  );
}
