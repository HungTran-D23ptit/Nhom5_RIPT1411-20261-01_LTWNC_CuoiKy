import { Badge } from './ui';

export default function WorkTaskBadges({ badge }) {
  if (!badge?.blocked) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <span title={`Đang chờ ${badge.blockingTaskIds.length} task tiền đề`}>
        <Badge tone="danger">Bị chặn</Badge>
      </span>
    </span>
  );
}
