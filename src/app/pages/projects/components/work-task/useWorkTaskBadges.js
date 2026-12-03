import { useCallback, useEffect, useState } from 'react';
import { getProjectTimeSummary, listBlockedTasks } from 'api/work';

/**
 * Nhãn trên thẻ Kanban/danh sách (đã thống nhất với phần Task):
 * - "Bị chặn": task còn tiền đề chưa xong (ưu tiên hiển thị trước)
 * - "Đang bấm giờ": task có phiên bấm giờ đang chạy (kèm ai đang bấm)
 * Gọi 2 API cấp dự án, không gọi theo từng thẻ.
 * Trả về { badges: Map<taskId, { blocked, blockingTaskIds, runningUserIds }>, reload }.
 */
export function useWorkTaskBadges(projectId) {
  const [badges, setBadges] = useState(() => new Map());

  const reload = useCallback(async () => {
    if (!projectId) {
      setBadges(new Map());
      return;
    }
    try {
      const [blocked, summary] = await Promise.all([listBlockedTasks(projectId), getProjectTimeSummary(projectId)]);
      const next = new Map();
      for (const view of blocked.data || []) {
        next.set(view.taskId, { blocked: true, blockingTaskIds: view.blockingTaskIds, runningUserIds: [] });
      }
      for (const task of summary.data?.tasks || []) {
        const runningUserIds = task.byUser.filter((u) => u.running).map((u) => u.userId);
        if (!runningUserIds.length) continue;
        const current = next.get(task.taskId) || { blocked: false, blockingTaskIds: [] };
        next.set(task.taskId, { ...current, runningUserIds });
      }
      setBadges(next);
    } catch {
      // Nhãn là phụ: lỗi mạng/quyền thì không hiện nhãn, không làm hỏng bảng.
      setBadges(new Map());
    }
  }, [projectId]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { badges, reload };
}
