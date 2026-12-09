export function isDependencyBlocked(task, column, blocked) {
  return Boolean(blocked && column.statusGroup !== 'TODO' && column.statusGroup !== task.status);
}

export function isSamePlacement(board, task, columnId, beforeTaskId) {
  if (task.columnId !== columnId) return false;
  const cards = board.boardIssues.filter((card) => card.columnId === columnId);
  const index = cards.findIndex((card) => card.id === task.id);
  if (index < 0) return false;
  const next = cards[index + 1];
  return next ? next.id === beforeTaskId : beforeTaskId === null && !board.columnMeta[columnId]?.nextCursor;
}

export function applyTaskPlacement(board, task, updatedTask, beforeTaskId) {
  const boardIssues = board.boardIssues.filter(({ id }) => id !== task.id);
  const destination = board.columnMeta[updatedTask.columnId];
  if (beforeTaskId !== null) {
    const index = boardIssues.findIndex(({ id }) => id === beforeTaskId);
    if (index !== -1) boardIssues.splice(index, 0, updatedTask);
  } else if (!destination?.nextCursor) {
    boardIssues.push(updatedTask);
  }

  const columnMeta = { ...board.columnMeta };
  if (task.columnId !== updatedTask.columnId) {
    const source = columnMeta[task.columnId];
    if (source) columnMeta[task.columnId] = { ...source, taskCount: Math.max(source.taskCount - 1, 0) };
    if (destination) columnMeta[updatedTask.columnId] = { ...destination, taskCount: destination.taskCount + 1 };
  }
  return {
    boardIssues,
    columnMeta,
    unmappedTaskCount: task.columnId === null ? Math.max(board.unmappedTaskCount - 1, 0) : board.unmappedTaskCount,
  };
}
