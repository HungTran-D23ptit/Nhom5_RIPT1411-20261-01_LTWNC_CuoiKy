import { useCallback, useEffect, useMemo, useState } from 'react';
import { getProjectTaskListApi } from 'api/board.api';
import { unwrapData } from 'src/features/shared/types/api';
import { toIssue } from '../mappers';
import { filterListByPriority, TASK_LIST_PAGE_SIZE } from '../taskList';

export function useProjectTaskRows({ projectId, userId, enabled, revision, mode, query, page, priorities }) {
  const [result, setResult] = useState(null);
  const [retry, setRetry] = useState(0);
  const retryTaskRows = useCallback(() => setRetry((value) => value + 1), []);
  const readAll = mode !== 'list' || priorities.length > 0;
  const requestedPage = readAll ? 1 : page;
  const scope = useMemo(() => ({ projectId, userId, enabled, revision, mode, query, requestedPage, retry }),
    [projectId, userId, enabled, revision, mode, query, requestedPage, retry]);

  useEffect(() => {
    if (!projectId || !enabled) return;
    const controller = new AbortController();
    const limit = readAll ? 100 : TASK_LIST_PAGE_SIZE;
    const load = async () => {
      const pages = [];
      let pageNumber = requestedPage;
      do {
        const params = new URLSearchParams(query);
        params.set('view', 'list');
        params.set('page', String(pageNumber++));
        params.set('limit', String(limit));
        const response = await getProjectTaskListApi(projectId, params, { signal: controller.signal });
        if (controller.signal.aborted) return;
        const data = unwrapData(response.data);
        if (!Array.isArray(data?.items) || !Number.isInteger(data?.meta?.totalPages)) {
          throw new Error('Gateway trả dữ liệu danh sách công việc không hợp lệ.');
        }
        pages.push({ ...data, items: data.items.map((task) => toIssue(task)) });
        if (!readAll || pageNumber > data.meta.totalPages) break;
      } while (!controller.signal.aborted);

      if (controller.signal.aborted) return;
      const items = new Map();
      for (const resultPage of pages) {
        for (const issue of resultPage.items) items.set(issue.id, issue);
      }
      setResult({ scope, pages, issues: [...items.values()] });
    };
    load().catch((error) => {
      if (!controller.signal.aborted) setResult({ scope, error });
    });
    return () => controller.abort();
  }, [enabled, projectId, query, readAll, requestedPage, scope]);

  const current = enabled && result?.scope === scope ? result : null;
  const list = useMemo(() => {
    if (mode !== 'list' || !current?.pages) return undefined;
    return readAll ? filterListByPriority(current.pages, priorities, page, TASK_LIST_PAGE_SIZE) : current.pages[0];
  }, [mode, current, readAll, priorities, page]);
  const taskRows = useMemo(() => {
    if (mode === 'list') return list?.items;
    return priorities.length ? current?.issues?.filter((issue) => priorities.includes(issue.priority)) : current?.issues;
  }, [current, list, mode, priorities]);
  const updateTaskRows = (update) => {
    if (mode !== 'legacy') return;
    setResult((prev) => prev?.scope === scope && prev.issues ? { ...prev, issues: update(prev.issues) } : prev);
  };

  return {
    taskRows,
    list,
    taskRowsLoading: enabled && Boolean(projectId) && !current,
    taskRowsError: current?.error,
    retryTaskRows,
    updateTaskRows,
  };
}
