import { TaskDialog } from 'src/features/work-task/TaskDialog';
import { PROJECT_PERMISSION } from 'constants/projectPermissions';
import { useProject } from '../context/ProjectContext';

export function PlaneIssueModal({ onCreated } = {}) {
  const project = useProject();
  const canCreatePerm =
    typeof project.hasProjectPermission === 'function'
      ? project.hasProjectPermission(PROJECT_PERMISSION.TASK_CREATE)
      : true;
  if (
    !project.activeProjectId ||
    !project.isCreateModalOpen ||
    !project.canCreateTasks ||
    project.isReadOnly ||
    project.isProjectClosed ||
    !canCreatePerm
  ) {
    return null;
  }

  const close = () => {
    project.setIsCreateModalOpen(false);
    project.setCreateDefaultColumnId('');
  };

  return (
    <TaskDialog
      key={`${project.currentUser.id}:${project.activeProjectId}`}
      project={project}
      creating
      mode="modal"
      onClose={close}
      onCreated={(task) => {
        close();
        project.setActiveModalIssue(task);
        void project.refreshBoard();
        onCreated?.();
      }}
    />
  );
}
