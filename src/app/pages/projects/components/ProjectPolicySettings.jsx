import { useState, useEffect } from 'react';
import {
  getProjectEvidencePolicyApi,
  updateProjectEvidencePolicyApi,
} from 'api/workspace.api';
import { useProject } from '../context/ProjectContext';
import { PROJECT_PERMISSION } from 'constants/projectPermissions';

export default function ProjectPolicySettings({ projectId }) {
  const { hasProjectPermission, isProjectClosed } = useProject();
  const canManagePolicy =
    hasProjectPermission(PROJECT_PERMISSION.PROJECT_POLICY_MANAGE) && !isProjectClosed;
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [mode, setMode] = useState('OPTIONAL');
  const [supplementDeadlineHours, setSupplementDeadlineHours] = useState(24);
  const [requireOwnerApproval, setRequireOwnerApproval] = useState(true);
  const [allowSelfApproval, setAllowSelfApproval] = useState(false);

  useEffect(() => {
    if (!projectId) return;
    let active = true;
    setLoading(true);
    getProjectEvidencePolicyApi(projectId, { skipToast: true })
      .then((res) => {
        if (!active) return;
        const data = res?.data?.data || res?.data || {};
        setMode(data.mode || 'OPTIONAL');
        setSupplementDeadlineHours(data.supplementDeadlineHours || 24);
        setRequireOwnerApproval(data.requireOwnerApproval ?? true);
        setAllowSelfApproval(data.allowSelfApproval ?? false);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [projectId]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!projectId || !canManagePolicy) return;
    setSaving(true);
    try {
      const payload = {
        mode,
        requireOwnerApproval,
        allowSelfApproval,
        ...(mode === 'SUPPLEMENT_AFTER_APPROVAL'
          ? { supplementDeadlineHours: Number(supplementDeadlineHours) || 24 }
          : {}),
      };
      await updateProjectEvidencePolicyApi(projectId, payload);
    } finally {
      setSaving(false);
    }
  };

  if (!projectId) {
    return (
      <div className="p-6 rounded-xl border border-dashed border-[#cbd5e1] dark:border-[#1e293b] text-center text-xs text-[#64748b]">
        Hãy chọn hoặc tạo một dự án trên hệ thống để cấu hình chính sách duyệt task và minh chứng.
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSave}
      className="p-6 rounded-xl border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#0c111d] shadow-2xs space-y-5"
    >
      <div>
        <h3 className="text-sm font-bold text-[#0f172a] dark:text-[#f8fafc]">
          Chính sách duyệt công việc & Yêu cầu minh chứng
        </h3>
        <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-1">
          Cấu hình quy tắc bắt buộc nộp minh chứng khi thành viên nộp kết quả công việc (đồng bộ trực tiếp với Board Service)
        </p>
      </div>

      {loading ? (
        <div className="text-xs text-[#64748b] py-4">Đang tải cấu hình chính sách...</div>
      ) : (
        <>
          <div className="space-y-2.5">
            <label className="text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] block">
              Chế độ yêu cầu minh chứng
            </label>
            {[
              {
                value: 'OPTIONAL',
                title: 'Không bắt buộc (OPTIONAL)',
                desc: 'Thành viên có thể nộp kết quả công việc mà không cần đính kèm minh chứng.',
              },
              {
                value: 'BEFORE_APPROVAL',
                title: 'Bắt buộc trước khi duyệt (BEFORE_APPROVAL)',
                desc: 'Bắt buộc đính kèm minh chứng hợp lệ trước khi người duyệt phê duyệt hoàn thành.',
              },
              {
                value: 'SUPPLEMENT_AFTER_APPROVAL',
                title: 'Cho phép bổ sung sau duyệt (SUPPLEMENT_AFTER_APPROVAL)',
                desc: 'Có thể duyệt trước và yêu cầu bổ sung minh chứng trong thời hạn quy định.',
              },
            ].map((item) => (
              <label
                key={item.value}
                className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                  mode === item.value
                    ? 'border-[#3f76ff] bg-[#3f76ff]/5'
                    : 'border-[#e2e8f0] dark:border-[#1e293b]'
                }`}
              >
                <input
                  type="radio"
                  name="evidenceMode"
                  value={item.value}
                  checked={mode === item.value}
                  disabled={!canManagePolicy}
                  onChange={() => setMode(item.value)}
                  className="mt-0.5 text-[#3f76ff] disabled:opacity-50"
                />
                <div>
                  <div className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc]">
                    {item.title}
                  </div>
                  <div className="text-[11px] text-[#64748b] dark:text-[#94a3b8] mt-0.5">
                    {item.desc}
                  </div>
                </div>
              </label>
            ))}
          </div>

          {mode === 'SUPPLEMENT_AFTER_APPROVAL' && (
            <div className="max-w-xs">
              <label className="text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] block mb-1">
                Hạn bổ sung minh chứng sau duyệt (giờ) *
              </label>
              <input
                type="number"
                min={1}
                required
                disabled={!canManagePolicy}
                value={supplementDeadlineHours}
                onChange={(e) => setSupplementDeadlineHours(e.target.value)}
                className="w-full h-9 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-[#fbfcfd] dark:bg-[#131b2e] px-3 text-xs disabled:opacity-60"
              />
            </div>
          )}

          <div className="space-y-2.5 pt-3 border-t border-[#e2e8f0] dark:border-[#1e293b]">
            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc]">
                  Yêu cầu phê duyệt trước khi chuyển sang Hoàn thành (Done)
                </div>
                <div className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                  Chỉ Owner hoặc vai trò có quyền duyệt kết quả mới được xác nhận hoàn thành
                </div>
              </div>
              <input
                type="checkbox"
                disabled={!canManagePolicy}
                checked={requireOwnerApproval}
                onChange={(e) => setRequireOwnerApproval(e.target.checked)}
                className="h-4 w-4 rounded border-[#cbd5e1] text-[#3f76ff] disabled:opacity-50"
              />
            </label>

            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc]">
                  Cho phép tự duyệt công việc của chính mình
                </div>
                <div className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                  Tắt tùy chọn này để đảm bảo tách biệt giữa người thực hiện và người phê duyệt
                </div>
              </div>
              <input
                type="checkbox"
                disabled={!canManagePolicy}
                checked={allowSelfApproval}
                onChange={(e) => setAllowSelfApproval(e.target.checked)}
                className="h-4 w-4 rounded border-[#cbd5e1] text-[#3f76ff] disabled:opacity-50"
              />
            </label>
          </div>

          {canManagePolicy && (
            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-[#3f76ff] hover:bg-[#2b64f3] disabled:opacity-50 text-white text-xs font-semibold shadow-xs cursor-pointer"
              >
                {saving ? 'Đang lưu...' : 'Lưu chính sách'}
              </button>
            </div>
          )}
        </>
      )}
    </form>
  );
}

