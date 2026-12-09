import { useEffect, useMemo, useState } from 'react';
import { readProjectLabels } from 'src/features/work-task/useProjectLabels';

export function useMyTaskLabels({ userId, revision, projectIds }) {
  const projectKey = JSON.stringify([...new Set(projectIds.filter(Boolean))].sort());
  const scope = useMemo(() => ({ userId, revision, catalogs: new Map() }), [userId, revision]);
  const [retry, setRetry] = useState(0);
  const [, setVersion] = useState(0);

  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    const { signal } = controller;
    const store = (id, data) => {
      if (signal.aborted) return;
      scope.catalogs.set(id, data);
      setVersion((value) => value + 1);
    };
    for (const id of JSON.parse(projectKey)) {
      if (scope.catalogs.has(id)) continue;
      readProjectLabels(id, signal).then((items) => store(id, { items })).catch((error) => store(id, { error }));
    }
    return () => controller.abort();
  }, [userId, scope, projectKey, retry]);

  const retryCatalog = (id) => {
    scope.catalogs.delete(id);
    setRetry((value) => value + 1);
  };
  return { catalogs: scope.catalogs, retryCatalog };
}
