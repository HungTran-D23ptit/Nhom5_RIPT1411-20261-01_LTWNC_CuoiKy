import { useEffect, useState } from 'react';
import { getProjectTaskListApi } from 'api/board.api';
import { unwrapData } from 'src/features/shared/types/api';
import { toIssue } from '../mappers';

export function useProjectTaskRows(projectId, enabled, boardRevision) {
  const [result, setResult] = useState(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!projectId || !enabled) return;
    const controller = new AbortController();
    const load = async () => {
      const issues = new Map();
      let hasMore = true;
      for (let page = 1; hasMore; page++) {
        const response = await getProjectTaskListApi(projectId, { view: 'list', page, limit: 100 }, { signal: controller.signal });
        if (controller.signal.aborted) return;
        const data = unwrapData(response.data);
        for (const task of data.items) issues.set(task.id, toIssue(task));
        hasMore = page < data.meta.totalPages;
      }
      setResult({ projectId, boardRevision, retry, issues: [...issues.values()] });
    };
    load().catch((error) => {
      if (!controller.signal.aborted) setResult({ projectId, boardRevision, retry, error });
    });
    return () => controller.abort();
  }, [projectId, enabled, boardRevision, retry]);

  const current = result?.projectId === projectId && result.boardRevision === boardRevision && result.retry === retry ? result : null;
  const updateTaskRows = (update) => setResult((prev) => prev?.projectId === projectId &&
    prev.boardRevision === boardRevision && prev.retry === retry && prev.issues
    ? { ...prev, issues: update(prev.issues) }
    : prev);
  return {
    taskRows: enabled ? current?.issues : undefined,
    taskRowsLoading: enabled && Boolean(projectId) && !current,
    taskRowsError: enabled ? current?.error : undefined,
    retryTaskRows: () => setRetry((value) => value + 1),
    updateTaskRows,
  };
}
