import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createProjectLabelApi, deleteProjectLabelApi, getProjectLabelsApi, updateProjectLabelApi } from 'api/board.api';
import { unwrapData } from 'src/features/shared/types/api';

const empty = { items: [], status: 'loading', error: null, lastRemoved: null };

export function normalizeLabelName(name) {
  return name.trim().replace(/\s+/g, ' ').normalize('NFC').toLowerCase().normalize('NFC');
}

export async function readProjectLabels(projectId, signal) {
  const items = new Map();
  let totalPages = 1;
  for (let page = 1; page <= totalPages; page += 1) {
    const response = await getProjectLabelsApi(projectId, {
      params: { page, limit: 100 }, signal, skipToast: true,
    });
    if (signal.aborted) return [];
    const data = unwrapData(response.data);
    const rows = Array.isArray(data) ? data : data?.items;
    if (!Array.isArray(rows)) throw new Error('Không đọc được danh mục nhãn.');
    for (const row of rows) {
      const id = row.id || row._id;
      if (id && typeof row.name === 'string') items.set(id, { id, name: row.name, color: row.color || '#3B82F6' });
    }
    totalPages = Array.isArray(data) ? 1 : data.meta?.totalPages ?? 1;
  }
  return [...items.values()];
}

export function useProjectLabels(projectId, userId) {
  const scope = useMemo(() => ({ projectId, userId }), [projectId, userId]);
  const current = useRef(scope);
  current.current = scope;
  const request = useRef(null);
  const [catalog, setCatalog] = useState(null);
  const state = catalog?.scope === scope ? catalog : empty;

  const refreshLabels = useCallback(async () => {
    if (!projectId || !userId || current.current !== scope) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const update = (changes) => setCatalog((previous) => ({
      ...(previous?.scope === scope ? previous : empty), scope, ...changes,
    }));
    update({ status: 'loading', error: null });
    try {
      const items = await readProjectLabels(projectId, controller.signal);
      if (!controller.signal.aborted && current.current === scope) update({ items, status: 'ready' });
    } catch (error) {
      if (!controller.signal.aborted && current.current === scope) update({ status: 'error', error });
    }
  }, [projectId, scope, userId]);

  useEffect(() => {
    current.current = scope;
    void refreshLabels();
    return () => {
      if (current.current === scope) current.current = null;
      request.current?.abort();
    };
  }, [refreshLabels, scope]);

  function commit(change) {
    if (current.current !== scope) return false;
    request.current?.abort();
    setCatalog((previous) => {
      const base = previous?.scope === scope ? previous : empty;
      return { ...base, ...change(base), scope };
    });
    void refreshLabels();
    return true;
  }

  async function saveLabel(labelId, payload) {
    const response = labelId
      ? await updateProjectLabelApi(projectId, labelId, payload)
      : await createProjectLabelApi(projectId, payload);
    const label = unwrapData(response.data);
    if (!label?.id) {
      void refreshLabels();
      throw new Error('Không đọc được nhãn sau khi lưu.');
    }
    return commit(({ items }) => ({ items: [...items.filter(({ id }) => id !== label.id), label] }));
  }

  async function removeLabel(labelId) {
    const response = await deleteProjectLabelApi(projectId, labelId);
    if (response.status !== 204) throw new Error('Gateway chưa xác nhận xóa nhãn.');
    return commit(({ items }) => ({ items: items.filter(({ id }) => id !== labelId), lastRemoved: { id: labelId } }));
  }

  return {
    labels: state.items, labelsStatus: projectId ? state.status : 'idle', labelsError: state.error,
    refreshLabels, saveLabel, removeLabel, lastRemovedLabel: state.lastRemoved,
  };
}
