import { ViewColumnsIcon, TableCellsIcon, UserIcon, ChartBarIcon } from '@heroicons/react/24/outline';
import DashboardsIcon from 'assets/dualicons/dashboards.svg?react';
import { NAV_TYPE_ROOT, NAV_TYPE_ITEM } from 'constants/app.constant';

export const projects = {
  id: 'projects',
  type: NAV_TYPE_ROOT,
  path: '/projects',
  title: 'Dự án Kanban',
  transKey: 'nav.projects.title',
  Icon: DashboardsIcon,
  childs: [
    {
      id: 'projects.kanban',
      path: '/projects/kanban',
      type: NAV_TYPE_ITEM,
      title: 'Bảng Kanban',
      transKey: 'nav.projects.kanban',
      Icon: ViewColumnsIcon,
    },
    {
      id: 'projects.list',
      path: '/projects/list',
      type: NAV_TYPE_ITEM,
      title: 'Dạng bảng (List)',
      transKey: 'nav.projects.list',
      Icon: TableCellsIcon,
    },
    {
      id: 'projects.my-issues',
      path: '/projects/my-issues',
      type: NAV_TYPE_ITEM,
      title: 'Việc của tôi',
      transKey: 'nav.projects.my-issues',
      Icon: UserIcon,
    },
    {
      id: 'projects.analytics',
      path: '/projects/analytics',
      type: NAV_TYPE_ITEM,
      title: 'Dashboard & Báo cáo',
      transKey: 'nav.projects.analytics',
      Icon: ChartBarIcon,
    },
  ],
};

