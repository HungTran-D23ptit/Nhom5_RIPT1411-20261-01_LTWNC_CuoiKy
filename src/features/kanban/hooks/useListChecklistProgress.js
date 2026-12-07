import { useEffect, useRef, useState } from 'react';
import { getTaskChecklistApi } from 'api/board.api';
import { unwrapData } from 'src/features/shared/types/api';

const CONCURRENT_CHECKLIST_READS = 4;
const EMPTY_ERRORS = new Map();

export function useListChecklistProgress({ projectId, rows, cache, rememberChecklist, refreshRows }) {
  const [retry, setRetry] = useState(0);
  const [failed, setFailed] = useState(null);
  const errors = failed?.rows === rows ? failed.errors : EMPTY_ERRORS;
  const latest = useRef(null);
  latest.current = { cache, errors };
  const reconciled = useRef(new Map());

  useEffect(() => {
    if (!projectId || !rows.length) return;
    const controller = new AbortController();
    const queue = rows.filter(({ id, version }) => latest.current.cache?.get(id)?.version !== version && !latest.current.errors.has(id));
    let refreshNeeded = false;

    const worker = async () => {
      while (queue.length && !controller.signal.aborted) {
        const { id, version } = queue.shift();
        try {
          const response = await getTaskChecklistApi(projectId, id, { signal: controller.signal });
          if (controller.signal.aborted) return;
          const data = unwrapData(response.data);
          if (!Number.isSafeInteger(data?.version) || !['completed', 'total', 'percent'].every((key) => Number.isSafeInteger(data.progress?.[key]))) {
            throw new Error('Không đọc được tiến độ checklist.');
          }
          if (data.version !== version) {
            if (reconciled.current.get(id) !== version) {
              reconciled.current.set(id, version);
              refreshNeeded = true;
            }
            throw new Error('Công việc vừa được cập nhật.');
          }
          rememberChecklist(id, data);
        } catch (error) {
          if (controller.signal.aborted) return;
          setFailed((previous) => ({ rows, errors: new Map([...(previous?.rows === rows ? previous.errors : []), [id, error]]) }));
        }
      }
    };

    void Promise.all(Array.from({ length: Math.min(CONCURRENT_CHECKLIST_READS, queue.length) }, worker)).then(() => {
      if (refreshNeeded && !controller.signal.aborted) refreshRows();
    });
    return () => controller.abort();
  }, [projectId, rememberChecklist, refreshRows, retry, rows]);

  const retryChecklist = (id) => {
    setFailed({ rows, errors: new Map([...errors].filter(([taskId]) => taskId !== id)) });
    setRetry((value) => value + 1);
  };
  return { errors, retryChecklist };
}
