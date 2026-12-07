import { useCallback, useEffect, useMemo, useState } from 'react';
import { EMPTY_TASK_FILTERS, taskFilterParams } from '../taskList';

const DEFAULT_LIST_ORDER = { sortBy: 'dueDate', sortDir: 'asc', groupBy: 'none' };

export function useWorkTaskFilters(projectId, userId) {
  const scope = useMemo(() => ({ projectId, userId }), [projectId, userId]);
  const [saved, setSaved] = useState(null);
  const [search, setSearch] = useState(null);
  const [listOrder, setListOrder] = useState(DEFAULT_LIST_ORDER);
  const [listPosition, setListPosition] = useState(null);
  const filters = saved?.scope === scope ? saved.filters : EMPTY_TASK_FILTERS;
  const setFilters = useCallback((next) => setSaved((previous) => ({
    scope,
    filters: typeof next === 'function' ? next(previous?.scope === scope ? previous.filters : EMPTY_TASK_FILTERS) : next,
  })), [scope]);

  const rawSearch = filters.q.trim();
  useEffect(() => {
    if (!rawSearch) return;
    const timeout = setTimeout(() => setSearch({ scope, value: rawSearch }), 300);
    return () => clearTimeout(timeout);
  }, [scope, rawSearch]);

  const q = rawSearch && search?.scope === scope ? search.value : '';
  const dueDateError = filters.dueFrom && filters.dueTo && filters.dueFrom > filters.dueTo
    ? 'Hạn chót đến phải từ ngày bắt đầu khoảng lọc trở đi.' : '';
  const query = taskFilterParams({ ...filters, q }).toString();
  const listParams = new URLSearchParams(query);
  for (const [key, value] of Object.entries(listOrder)) listParams.set(key, value);
  const listQuery = listParams.toString();
  const listScope = useMemo(() => ({ scope, listQuery, priorities: filters.priorities, rawSearch }),
    [scope, listQuery, filters.priorities, rawSearch]);
  const listPage = listPosition?.scope === listScope ? listPosition.page : 1;
  const setListPage = useCallback((page) => setListPosition({ scope: listScope, page }), [listScope]);

  const filterCount = filters.assignees.length + filters.labels.length + filters.states.length + filters.priorities.length
    + Number(Boolean(rawSearch)) + Number(Boolean(filters.dueFrom || filters.dueTo));

  return {
    filters, setFilters, filterCount, dueDateError, query, searchPending: Boolean(rawSearch && q !== rawSearch),
    listOrder, setListOrder, listQuery, listPage, setListPage,
    clearFilters: () => { setFilters(EMPTY_TASK_FILTERS); setSearch(null); },
  };
}
