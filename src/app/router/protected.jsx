import { Navigate } from "react-router";
import AuthGuard from "middleware/AuthGuard";

const protectedRoutes = {
  id: "protected",
  Component: AuthGuard,
  children: [
    {
      index: true,
      element: <Navigate to="/projects/kanban" />,
    },
    {
      path: "dashboards",
      element: <Navigate to="/projects/analytics" />,
    },
    {
      path: "settings",
      element: <Navigate to="/projects/settings" />,
    },
    {
      path: "profile",
      element: <Navigate to="/projects/profile" />,
    },
    {
      path: "roles",
      element: <Navigate to="/projects/roles" />,
    },
    {
      path: "users",
      element: <Navigate to="/projects/users" />,
    },
    {
      path: "projects",
      lazy: async () => ({
        Component: (await import("app/pages/projects/layout/PlaneLayout")).default,
      }),
      children: [
        {
          index: true,
          element: <Navigate to="/projects/kanban" />,
        },
        {
          path: "home",
          lazy: async () => ({
            Component: (await import("app/pages/projects/WorkspacesHomePage")).default,
          }),
        },
        {
          path: "overview",
          lazy: async () => ({
            Component: (await import("src/features/project-overview/pages/ProjectOverviewPage")).default,
          }),
        },
        {
          path: "kanban",
          lazy: async () => ({
            Component: (await import("app/pages/projects/KanbanPage")).default,
          }),
        },
        {
          path: ":projectId/kanban",
          lazy: async () => ({
            Component: (await import("app/pages/projects/KanbanPage")).default,
          }),
        },
        {
          path: "list",
          lazy: async () => ({
            Component: (await import("app/pages/projects/ListPage")).default,
          }),
        },
        {
          path: "my-issues",
          lazy: async () => ({
            Component: (await import("app/pages/projects/MyIssuesPage")).default,
          }),
        },
        {
          path: ":projectId/my-issues",
          lazy: async () => ({
            Component: (await import("app/pages/projects/MyIssuesPage")).default,
          }),
        },
        {
          path: ":projectId/progress",
          lazy: async () => ({
            Component: (await import("src/features/work-progress/ProjectProgressPage")).default,
          }),
        },
        {
          path: "evidence",
          lazy: async () => ({
            Component: (await import("src/features/evidence/pages/EvidenceProjectRedirect")).default,
          }),
        },
        {
          path: ":projectId/evidence",
          lazy: async () => ({
            Component: (await import("src/features/evidence/pages/EvidencePage")).default,
          }),
        },
        {
          path: "activity",
          lazy: async () => ({
            Component: (await import("src/features/activity/pages/ActivityProjectRedirect")).default,
          }),
        },
        {
          path: ":projectId/activity",
          lazy: async () => ({
            Component: (await import("src/features/activity/pages/ActivityPage")).default,
          }),
        },
        {
          path: "notifications",
          lazy: async () => ({
            Component: (await import("src/features/notifications/pages/NotificationsPage")).default,
          }),
        },
        {
          path: "documents",
          lazy: async () => ({
            Component: (await import("src/features/documents/pages/DocumentsProjectRedirect")).default,
          }),
        },
        {
          path: ":projectId/documents",
          lazy: async () => ({
            Component: (await import("src/features/documents/pages/DocumentsPage")).default,
          }),
        },
        {
          path: "reports",
          lazy: async () => ({ Component: (await import("app/pages/projects/ReportsRoute")).default }),
        },
        {
          path: "analytics",
          lazy: async () => ({
            Component: (await import("app/pages/projects/AnalyticsPage")).default,
          }),
        },
        {
          path: "cycles",
          lazy: async () => ({
            Component: (await import("app/pages/projects/CyclesPage")).default,
          }),
        },
        {
          path: "modules",
          lazy: async () => ({
            Component: (await import("app/pages/projects/ModulesPage")).default,
          }),
        },
        {
          path: "requirements",
          lazy: async () => ({
            Component: (await import("app/pages/projects/RequirementsRoute")).default,
          }),
        },
        {
          path: "calendar",
          lazy: async () => ({
            Component: (await import("app/pages/projects/CalendarPage")).default,
          }),
        },
        {
          path: ":projectId?/timeline",
          lazy: async () => ({
            Component: (await import("app/pages/projects/TimelinePage")).default,
          }),
        },
        {
          path: "views",
          lazy: async () => ({
            Component: (await import("app/pages/projects/ViewsPage")).default,
          }),
        },
        {
          path: "pages",
          lazy: async () => ({
            Component: (await import("src/features/documents/pages/DocumentsProjectRedirect")).default,
          }),
        },

        {
          path: "settings",
          lazy: async () => ({
            Component: (await import("app/pages/projects/SettingsPage")).default,
          }),
        },
        {
          path: "roles",
          lazy: async () => ({
            Component: (await import("app/pages/projects/RolesPage")).default,
          }),
        },
        {
          path: "users",
          lazy: async () => ({
            Component: (await import("app/pages/projects/UsersPage")).default,
          }),
        },
        {
          path: "profile",
          lazy: async () => ({
            Component: (await import("app/pages/projects/ProfilePage")).default,
          }),
        },
      ],
    },
  ],
};

export { protectedRoutes };
