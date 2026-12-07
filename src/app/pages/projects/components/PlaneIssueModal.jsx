import { TaskDialog } from 'src/features/work-task/TaskDialog';
import { useProject } from '../context/ProjectContext';

export function PlaneIssueModal({ onCreated } = {}) {
  const project = useProject();
  if (!project.activeProjectId || !project.isCreateModalOpen || !project.canCreateTasks || project.isReadOnly) return null;

  const close = () => {
    project.setIsCreateModalOpen(false);
    project.setCreateDefaultColumnId('');
  };

  return <TaskDialog key={`${project.currentUser.id}:${project.activeProjectId}`} project={project} creating mode="modal" onClose={close} onCreated={(task) => {
    close();
    project.setActiveModalIssue(task);
    void project.refreshBoard();
    onCreated?.();
  }} />;
}
