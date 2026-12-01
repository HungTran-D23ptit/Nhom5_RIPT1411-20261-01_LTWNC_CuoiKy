import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import axios from 'utils/axios';
import RequirementsPage from './RequirementsPage';

/**
 * Route /projects/requirements (mục 46 — Yêu cầu dự án).
 *
 * Giao diện chưa có cơ chế chọn dự án thật (ProjectContext còn dùng dữ liệu mẫu), nên mã dự án
 * được lấy theo thứ tự: `?projectId=` trên URL -> dự án đã chọn lần trước -> dự án đầu tiên mà
 * người dùng là thành viên (`GET /api/workspaces/projects/mine`).
 * Khi nhóm chốt cách chọn dự án (route `/projects/:projectId/...`), chỉ cần truyền projectId vào
 * <RequirementsPage /> và bỏ phần chọn tạm này.
 */
const STORAGE_KEY = 'groupwork_requirements_project';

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

export default function RequirementsRoute() {
  const [searchParams, setSearchParams] = useSearchParams();
  const fromUrl = searchParams.get('projectId')?.trim() || '';
  const [projectIds, setProjectIds] = useState([]);
  const [selected, setSelected] = useState(() => fromUrl || readSaved());
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let cancelled = false;
    axios
      .get('/api/workspaces/projects/mine', { skipToast: true })
      .then((res) => {
        if (cancelled) return;
        const body = res.data?.data ?? res.data;
        const ids = Array.isArray(body?.projectIds) ? body.projectIds.map(String) : [];
        setProjectIds(ids);
        setSelected((current) => current || ids[0] || '');
      })
      .catch(() => {
        if (!cancelled) setLoadError('Không tải được danh sách dự án của bạn.');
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

  const options = selected && !projectIds.includes(selected) ? [selected, ...projectIds] : projectIds;

  return (
    <div className="flex h-full min-h-full flex-col">
      {options.length > 1 && (
        <div className="flex items-center gap-2 border-b border-[#e2e8f0] bg-[#f8fafc] px-4 py-2 text-xs text-[#64748b] dark:border-[#1e293b] dark:bg-[#0c111d] dark:text-[#94a3b8]">
          <label htmlFor="requirements-project">Dự án</label>
          <select
            id="requirements-project"
            value={selected}
            onChange={(e) => choose(e.target.value)}
            className="h-7 rounded-md border border-[#e2e8f0] bg-white px-2 text-xs text-[#0f172a] dark:border-[#1e293b] dark:bg-[#131b2e] dark:text-[#f8fafc]"
          >
            {options.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>
        </div>
      )}
      {!selected && loadError ? (
        <div className="p-6 text-sm text-[#64748b]">{loadError}</div>
      ) : (
        <div className="min-h-0 flex-1">
          <RequirementsPage projectId={selected} />
        </div>
      )}
    </div>
  );
}
