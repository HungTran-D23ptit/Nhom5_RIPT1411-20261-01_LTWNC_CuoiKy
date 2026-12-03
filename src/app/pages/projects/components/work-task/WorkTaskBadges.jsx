import { Badge } from './ui';

/** Nhãn cạnh tên task trên thẻ Kanban/danh sách: <WorkTaskBadges badge={badges.get(task.id)} /> */
export default function WorkTaskBadges({ badge, memberName = (id) => id }) {
  if (!badge || (!badge.blocked && !badge.runningUserIds?.length)) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {badge.blocked && (
        <span title={`Đang chờ ${badge.blockingTaskIds.length} task tiền đề`}>
          <Badge tone="danger">Bị chặn</Badge>
        </span>
      )}
      {badge.runningUserIds?.length > 0 && (
        <span title={`Đang bấm giờ: ${badge.runningUserIds.map(memberName).join(', ')}`}>
          <Badge tone="success">Đang bấm giờ</Badge>
        </span>
      )}
    </span>
  );
}
