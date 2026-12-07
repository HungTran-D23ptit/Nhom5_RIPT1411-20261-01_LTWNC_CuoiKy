import { TaskDialog } from 'src/features/work-task/TaskDialog';
import { useProject } from '../context/ProjectContext';

/** @param {{ linkedTaskId?: string | null, onCloseLink?: () => void }} [props] */
export function PlanePeekOverview({ linkedTaskId, onCloseLink } = {}) {
  const project = useProject();
  const selection = linkedTaskId ? { id: linkedTaskId } : project.activeModalIssue;
  if (!project.activeProjectId || !selection || (selection.projectId && selection.projectId !== project.activeProjectId)) return null;

  return <TaskDialog key={`${project.currentUser.id}:${project.activeProjectId}:${selection.id}`} project={project} selection={selection} mode={project.peekMode} onClose={() => {
    project.setActiveModalIssue(null);
    onCloseLink?.();
  }} />;
}
