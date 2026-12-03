import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import axios from 'utils/axios';
import ReportsPage from './ReportsPage';

/**
 * Route /projects/reports.
 *
 * Giao diện chưa có cơ chế chọn dự án thật (ProjectContext còn dùng dữ liệu mẫu), nên mã dự án
 * được lấy theo thứ tự: `?projectId=` trên URL -> dự án đã chọn lần trước -> dự án đầu tiên mà
 * người dùng là thành viên (`GET /api/workspaces/projects/mine`). Khi chạy dev có thêm dự án mẫu
 * `demo-analytics` (backend phải bật ANALYTICS_DEV_MODE).
 * Khi nhóm chốt route `/projects/:projectId/...`, chỉ cần truyền projectId vào <ReportsPage />.
 */
const STORAGE_KEY = 'groupwork_reports_project';
const DEMO_PROJECT_ID = 'demo-analytics';
const SHOW_DEMO = import.meta.env.DEV;

const readSaved = () => {
  try {
    return localStorage.getItem(STORAGE_KEY) || '';
  } catch {
    return '';
  }
};

const save = (value) => {
  try {
    localStorage.setItem(STORAGE_KEY, value);
  } catch {
    /* bỏ qua khi trình duyệt chặn lưu trữ */
  }
};

export default function ReportsRoute() {
  const [searchParams, setSearchParams] = useSearchParams();
  const fromUrl = searchParams.get('projectId')?.trim() || '';
  const [projectIds, setProjectIds] = useState([]);
  const [selected, setSelected] = useState(() => fromUrl || readSaved());
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    axios
      .get('/api/workspaces/projects/mine', { skipToast: true })
      .then((res) => {
        if (cancelled) return;
        const body = res.data?.data ?? res.data;
        const ids = Array.isArray(body?.projectIds) ? body.projectIds.map(String) : [];
        setProjectIds(ids);
        setSelected((current) => current || ids[0] || (SHOW_DEMO ? DEMO_PROJECT_ID : ''));
      })
      .catch(() => {
        if (!cancelled) setSelected((current) => current || (SHOW_DEMO ? DEMO_PROJECT_ID : ''));
      })
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (fromUrl && fromUrl !== selected) setSelected(fromUrl);
  }, [fromUrl, selected]);

  useEffect(() => {
    if (selected) save(selected);
  }, [selected]);

  const choose = (value) => {
    setSelected(value);
    setSearchParams(value ? { projectId: value } : {});
  };

  const options = [...new Set([...(selected ? [selected] : []), ...projectIds, ...(SHOW_DEMO ? [DEMO_PROJECT_ID] : [])])];

  if (!selected) {
    return (
      <div className="p-6 text-sm text-[#64748b] dark:text-[#94a3b8]">
        {loaded ? 'Bạn chưa tham gia dự án nào nên chưa có báo cáo để xem.' : 'Đang tải danh sách dự án…'}
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-full flex-col">
      {options.length > 1 && (
        <div className="flex items-center gap-2 border-b border-[#e2e8f0] bg-white px-4 py-2 text-xs text-[#64748b] dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#94a3b8] print:hidden">
          <label htmlFor="reports-project">Dự án</label>
          <select
            id="reports-project"
            value={selected}
            onChange={(e) => choose(e.target.value)}
            className="h-7 rounded-md border border-[#e2e8f0] bg-white px-2 text-xs text-[#0f172a] dark:border-[#1e293b] dark:bg-[#0c111d] dark:text-[#f8fafc]"
          >
            {options.map((id) => (
              <option key={id} value={id}>
                {id === DEMO_PROJECT_ID ? 'Dự án mẫu (demo-analytics)' : id}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="min-h-0 flex-1">
        <ReportsPage projectId={selected} />
      </div>
    </div>
  );
}
