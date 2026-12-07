import { useEffect, useState } from 'react';
import { errorStatus } from 'src/features/kanban/errors';
import { unwrapData } from 'src/features/shared/types/api';

export async function readTaskFeedPage(readPage, projectId, taskId, page, limit, signal) {
  const { data } = await readPage(projectId, taskId, { page, limit }, { signal });
  const result = unwrapData(data);
  if (!Array.isArray(result?.items) || typeof result.meta?.totalPages !== 'number') {
    throw new Error('Máy chủ trả về danh sách không hợp lệ.');
  }
  return result;
}

export function useTaskFeed(readPage, projectId, taskId, itemKey) {
  const [request, setRequest] = useState({ page: 1 });
  const [result, setResult] = useState({ items: [] });
  const current = result.request === request;

  useEffect(() => {
    const controller = new AbortController();
    const { page } = request;
    readTaskFeedPage(readPage, projectId, taskId, page, 20, controller.signal).then(({ items, meta }) => {
      if (controller.signal.aborted) return;
      setResult((previous) => {
        const uniqueItems = new Map((page === 1 ? [] : previous.items).map((item) => [item[itemKey], item]));
        for (const item of items) uniqueItems.set(item[itemKey], item);
        return { request, items: [...uniqueItems.values()], hasMore: meta.hasNextPage ?? page < meta.totalPages };
      });
    }).catch((error) => {
      if (controller.signal.aborted) return;
      const clearItems = [401, 403, 404].includes(errorStatus(error));
      setResult((previous) => ({ request, items: clearItems ? [] : previous.items, error }));
    });
    return () => controller.abort();
  }, [readPage, projectId, taskId, itemKey, request]);

  const updateItems = (update) => setResult((previous) => ({ ...previous, items: update(previous.items) }));
  const refresh = (update) => {
    if (update) updateItems(update);
    setRequest({ page: 1 });
  };

  return {
    items: result.items,
    error: current ? result.error : null,
    loading: !current,
    hasMore: current && result.hasMore,
    updateItems,
    refresh,
    retry: () => setRequest({ page: request.page }),
    loadMore: () => setRequest({ page: request.page + 1 }),
  };
}
