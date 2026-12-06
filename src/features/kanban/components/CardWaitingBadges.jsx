import WorkTaskBadges from 'app/pages/projects/components/work-task/WorkTaskBadges';

export function CardWaitingBadges({ status, badge, memberName }) {
  return (
    <div className="flex flex-wrap justify-end gap-1">
      <WorkTaskBadges badge={badge} memberName={memberName} />
      {status === 'REVIEW' && (
        <span className="rounded bg-violet-100 px-1.5 py-0.5 text-[10px] font-medium text-violet-800 dark:bg-violet-950 dark:text-violet-300">
          Chờ duyệt
        </span>
      )}
    </div>
  );
}
