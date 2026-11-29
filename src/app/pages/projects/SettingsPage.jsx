import { useState } from 'react';
import { useProject } from './context/ProjectContext';
import { useAuthContext } from 'app/contexts/auth/context';
import { hasPermission } from 'utils/helper';
import { PERMISSION } from 'utils/constains';
import PlaneAvatar from './components/PlaneAvatar';
import RolePermissionSettings from './components/RolePermissionSettings';

export default function SettingsPage() {
  const {
    projectMeta,
    updateProjectMeta,
    members,
    features,
    toggleFeature,
    columns,
    addColumn,
    deleteColumn,
    labels,
    createLabel,
    deleteLabel,
  } = useProject();

  const { user: authUser } = useAuthContext();
  const canListRole = hasPermission(authUser, [PERMISSION.LIST_ROLE]);

  const [activeTab, setActiveTab] = useState('general');

  const [projectName, setProjectName] = useState(projectMeta.name);
  const [projectIdentifier, setProjectIdentifier] = useState(projectMeta.identifier);
  const [projectDesc, setProjectDesc] = useState(projectMeta.description);
  const [projectLead, setProjectLead] = useState(projectMeta.leadId);
  const [projectNetwork, setProjectNetwork] = useState(projectMeta.network);

  const [newLabelName, setNewLabelName] = useState('');
  const [newLabelColor, setNewLabelColor] = useState('#3b82f6');

  const [newColTitle, setNewColTitle] = useState('');
  const [newColColor, setNewColColor] = useState('blue');
  const [newColWip, setNewColWip] = useState(10);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('Member');
  const [isInviteOpen, setIsInviteOpen] = useState(false);

  const handleSaveGeneral = (e) => {
    e.preventDefault();
    updateProjectMeta({
      name: projectName,
      identifier: projectIdentifier,
      description: projectDesc,
      leadId: projectLead,
      network: projectNetwork,
    });
    alert('Đã cập nhật thông tin dự án thành công!');
  };

  const handleAddLabel = (e) => {
    e.preventDefault();
    if (!newLabelName.trim()) return;
    createLabel({ name: newLabelName.trim(), color: newLabelColor });
    setNewLabelName('');
  };

  const handleAddColumn = (e) => {
    e.preventDefault();
    if (!newColTitle.trim()) return;
    addColumn(newColTitle.trim(), newColColor, Number(newColWip) || 10);
    setNewColTitle('');
  };

  return (
    <div className="h-full flex flex-col bg-[#f8fafc] dark:bg-[#0c111d] overflow-y-auto select-none p-6">
      <div className="max-w-5xl w-full mx-auto space-y-6">
        <div className="pb-4 border-b border-[#e2e8f0] dark:border-[#1e293b]">
          <h2 className="text-base font-bold text-[#0f172a] dark:text-[#f8fafc]">
            Cài đặt dự án (Project Settings)
          </h2>
          <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-1">
            Tuỳ chỉnh cấu hình chung, quản lý tính năng, thành viên và luồng trạng thái
          </p>

          <div className="flex items-center gap-1 mt-4 overflow-x-auto pb-1">
            {[
              { id: 'general', label: 'Chung (General)', icon: '⚙' },
              { id: 'features', label: 'Tính năng (Features)', icon: '✨' },
              { id: 'members', label: 'Thành viên (Members)', icon: '👥' },
              ...(canListRole ? [{ id: 'roles', label: 'Vai trò & Phân quyền', icon: '🛡' }] : []),
              { id: 'states', label: 'Trạng thái (States)', icon: '🔄' },
              { id: 'labels', label: 'Nhãn dán (Labels)', icon: '🏷' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  activeTab === tab.id
                    ? 'bg-[#3f76ff] text-white shadow-xs'
                    : 'text-[#64748b] dark:text-[#94a3b8] hover:bg-[#e2e8f0] dark:hover:bg-[#1e293b] hover:text-[#0f172a] dark:hover:text-white'
                }`}
              >
                <span>{tab.icon}</span>
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
        </div>

        {activeTab === 'general' && (
          <form onSubmit={handleSaveGeneral} className="space-y-6">
            <div className="p-6 rounded-xl border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#0c111d] shadow-2xs space-y-4">
              <h3 className="text-sm font-bold text-[#0f172a] dark:text-[#f8fafc]">
                Thông tin cơ bản
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label className="text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] block mb-1">
                    Tên dự án
                  </label>
                  <input
                    type="text"
                    required
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    className="w-full h-9 rounded-lg border border-[#e2e8f0] bg-[#fbfcfd] dark:border-[#1e293b] dark:bg-[#131b2e] px-3 text-xs text-[#0f172a] dark:text-[#f8fafc] focus:border-[#3f76ff] focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] block mb-1">
                    Mã tiền tố (Identifier)
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={5}
                    value={projectIdentifier}
                    onChange={(e) => setProjectIdentifier(e.target.value.toUpperCase())}
                    className="w-full h-9 rounded-lg border border-[#e2e8f0] bg-[#fbfcfd] dark:border-[#1e293b] dark:bg-[#131b2e] px-3 text-xs font-mono font-bold text-[#3f76ff] focus:border-[#3f76ff] focus:outline-hidden uppercase"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] block mb-1">
                  Mô tả dự án
                </label>
                <textarea
                  value={projectDesc}
                  onChange={(e) => setProjectDesc(e.target.value)}
                  className="w-full h-24 p-3 rounded-lg border border-[#e2e8f0] bg-[#fbfcfd] dark:border-[#1e293b] dark:bg-[#131b2e] text-xs text-[#0f172a] dark:text-[#f8fafc] focus:border-[#3f76ff] focus:outline-hidden resize-none leading-relaxed"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] block mb-1">
                    Trưởng dự án (Project Lead)
                  </label>
                  <select
                    value={projectLead}
                    onChange={(e) => setProjectLead(e.target.value)}
                    className="w-full h-9 rounded-lg border border-[#e2e8f0] bg-[#fbfcfd] dark:border-[#1e293b] dark:bg-[#131b2e] px-2 text-xs text-[#0f172a] dark:text-[#f8fafc] focus:outline-hidden"
                  >
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.email})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] block mb-1">
                    Phạm vi truy cập mạng (Network)
                  </label>
                  <select
                    value={projectNetwork}
                    onChange={(e) => setProjectNetwork(e.target.value)}
                    className="w-full h-9 rounded-lg border border-[#e2e8f0] bg-[#fbfcfd] dark:border-[#1e293b] dark:bg-[#131b2e] px-2 text-xs text-[#0f172a] dark:text-[#f8fafc] focus:outline-hidden"
                  >
                    <option value="public">Công khai (Tất cả thành viên Workspace)</option>
                    <option value="private">Nội bộ riêng tư (Chỉ thành viên được chỉ định)</option>
                  </select>
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#3f76ff] hover:bg-[#2b64f3] text-white text-xs font-semibold shadow-xs cursor-pointer transition-colors"
                >
                  Lưu thay đổi
                </button>
              </div>
            </div>

            <div className="p-6 rounded-xl border border-[#ef4444]/30 bg-[#ef4444]/5 dark:bg-[#ef4444]/10 space-y-4">
              <h3 className="text-sm font-bold text-[#ef4444]">Khu vực nguy hiểm (Danger Zone)</h3>
              <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                Xoá hoặc lưu trữ dự án sẽ làm gián đoạn mọi liên kết công việc đang thực hiện.
              </p>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => alert('Dự án đã được chuyển vào kho lưu trữ!')}
                  className="px-3 py-1.5 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#131b2e] text-xs font-semibold text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9] cursor-pointer"
                >
                  Lưu trữ dự án
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (confirm('Bạn có chắc chắn muốn xoá hoàn toàn dự án này không?')) {
                      alert('Thao tác không thể hoàn tác trong chế độ thử nghiệm.');
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#ef4444] hover:bg-[#dc2626] text-white text-xs font-semibold cursor-pointer shadow-xs"
                >
                  Xoá dự án vĩnh viễn
                </button>
              </div>
            </div>
          </form>
        )}

        {activeTab === 'features' && (
          <div className="p-6 rounded-xl border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#0c111d] shadow-2xs space-y-4">
            <h3 className="text-sm font-bold text-[#0f172a] dark:text-[#f8fafc]">
              Bật / tắt các phân hệ tính năng (Feature Toggles)
            </h3>
            <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
              Tuỳ chỉnh phân hệ xuất hiện trên thanh điều hướng bên trái và thanh tab trên cùng
            </p>

            <div className="divide-y divide-[#e2e8f0] dark:divide-[#1e293b] pt-2">
              {[
                {
                  key: 'cycles',
                  title: 'Chu kỳ (Cycles)',
                  desc: 'Quản lý tiến độ theo sprint linh hoạt và phân bổ thẻ công việc theo từng giai đoạn.',
                  icon: '⏱',
                },
                {
                  key: 'modules',
                  title: 'Phân hệ (Modules)',
                  desc: 'Gom nhóm các tính năng lớn thành từng Module có người phụ trách riêng.',
                  icon: '❖',
                },
                {
                  key: 'views',
                  title: 'Chế độ xem (Views)',
                  desc: 'Lưu trữ các tổ hợp bộ lọc tuỳ chỉnh và cách sắp xếp yêu thích.',
                  icon: '🗂',
                },
                {
                  key: 'pages',
                  title: 'Tài liệu (Pages)',
                  desc: 'Soạn thảo tài liệu kỹ thuật và wiki tích hợp dạng Notion trực quan.',
                  icon: '📄',
                },
                {
                  key: 'analytics',
                  title: 'Báo cáo & Phân tích (Analytics)',
                  desc: 'Theo dõi biểu đồ tiến độ công việc, tỷ lệ phân bổ và hiệu suất nhóm.',
                  icon: '📊',
                },
              ].map((feat) => (
                <div key={feat.key} className="py-4 flex items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <span className="text-xl shrink-0 select-none">{feat.icon}</span>
                    <div>
                      <h4 className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc]">
                        {feat.title}
                      </h4>
                      <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-0.5">
                        {feat.desc}
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() => toggleFeature(feat.key)}
                    className={`w-11 h-6 rounded-full p-1 transition-colors cursor-pointer shrink-0 ${
                      features[feat.key] ? 'bg-[#3f76ff]' : 'bg-[#cbd5e1] dark:bg-[#334155]'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-full bg-white transition-transform ${
                        features[feat.key] ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'members' && (
          <div className="p-6 rounded-xl border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#0c111d] shadow-2xs space-y-4">
            <div className="flex items-center justify-between pb-2">
              <div>
                <h3 className="text-sm font-bold text-[#0f172a] dark:text-[#f8fafc]">
                  Thành viên dự án ({members.length})
                </h3>
                <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-0.5">
                  Quản lý quyền hạn và danh sách thành viên tham gia
                </p>
              </div>

              <button
                onClick={() => setIsInviteOpen(true)}
                className="h-8 px-3 rounded-lg bg-[#3f76ff] hover:bg-[#2b64f3] text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors"
              >
                + Mời thành viên
              </button>
            </div>

            <div className="divide-y divide-[#e2e8f0] dark:divide-[#1e293b]">
              {members.map((m) => (
                <div key={m.id} className="py-3 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <PlaneAvatar user={m} size="w-8 h-8" textSize="text-xs" />
                    <div>
                      <h4 className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc]">
                        {m.name}
                      </h4>
                      <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">{m.email}</p>
                    </div>
                  </div>

                  <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-[#f1f5f9] dark:bg-[#1e293b] text-[#475569] dark:text-[#cbd5e1] uppercase">
                    {m.role}
                  </span>
                </div>
              ))}
            </div>

            {isInviteOpen && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs select-none">
                <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0c111d] border border-[#e2e8f0] dark:border-[#1e293b] p-6 shadow-2xl space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-[#e2e8f0] dark:border-[#1e293b]">
                    <h4 className="text-sm font-bold text-[#0f172a] dark:text-[#f8fafc]">
                      Mời thành viên vào dự án
                    </h4>
                    <button
                      onClick={() => setIsInviteOpen(false)}
                      className="text-[#64748b] hover:text-[#0f172a] dark:hover:text-white cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] block mb-1">
                      Địa chỉ email
                    </label>
                    <input
                      type="email"
                      required
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder="vidu@ptit.edu.vn"
                      className="w-full h-9 rounded-lg border border-[#e2e8f0] bg-[#fbfcfd] dark:border-[#1e293b] dark:bg-[#131b2e] px-3 text-xs text-[#0f172a] dark:text-[#f8fafc] focus:border-[#3f76ff] focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] block mb-1">
                      Vai trò (Role)
                    </label>
                    <select
                      value={inviteRole}
                      onChange={(e) => setInviteRole(e.target.value)}
                      className="w-full h-9 rounded-lg border border-[#e2e8f0] bg-[#fbfcfd] dark:border-[#1e293b] dark:bg-[#131b2e] px-2 text-xs text-[#0f172a] dark:text-[#f8fafc] focus:outline-hidden"
                    >
                      <option value="Admin">Admin (Quản trị viên)</option>
                      <option value="Member">Member (Thành viên thực hiện)</option>
                      <option value="Viewer">Viewer (Chỉ xem)</option>
                    </select>
                  </div>

                  <div className="flex justify-end gap-2 pt-3 border-t border-[#e2e8f0] dark:border-[#1e293b]">
                    <button
                      type="button"
                      onClick={() => setIsInviteOpen(false)}
                      className="px-3 py-1.5 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] text-xs font-semibold text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9] cursor-pointer"
                    >
                      Huỷ
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        alert(`Đã gửi lời mời tham gia tới ${inviteEmail}!`);
                        setIsInviteOpen(false);
                        setInviteEmail('');
                      }}
                      className="px-4 py-1.5 rounded-lg bg-[#3f76ff] hover:bg-[#2b64f3] text-white text-xs font-semibold shadow-xs cursor-pointer"
                    >
                      Gửi lời mời
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'states' && (
          <div className="p-6 rounded-xl border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#0c111d] shadow-2xs space-y-4">
            <h3 className="text-sm font-bold text-[#0f172a] dark:text-[#f8fafc]">
              Luồng trạng thái công việc (Issue States & Workflow)
            </h3>
            <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
              Cấu hình các cột Kanban và trạng thái tiến độ của dự án
            </p>

            <form onSubmit={handleAddColumn} className="flex items-center gap-2 pt-2">
              <input
                type="text"
                required
                value={newColTitle}
                onChange={(e) => setNewColTitle(e.target.value)}
                placeholder="Tên trạng thái mới..."
                className="flex-1 h-9 rounded-lg border border-[#e2e8f0] bg-[#fbfcfd] dark:border-[#1e293b] dark:bg-[#131b2e] px-3 text-xs text-[#0f172a] dark:text-[#f8fafc] focus:border-[#3f76ff] focus:outline-hidden"
              />
              <select
                value={newColColor}
                onChange={(e) => setNewColColor(e.target.value)}
                className="w-32 h-9 rounded-lg border border-[#e2e8f0] bg-[#fbfcfd] dark:border-[#1e293b] dark:bg-[#131b2e] px-2 text-xs text-[#0f172a] dark:text-[#f8fafc] focus:outline-hidden"
              >
                <option value="slate">Xám (Slate)</option>
                <option value="amber">Vàng (Amber)</option>
                <option value="blue">Xanh dương (Blue)</option>
                <option value="purple">Tím (Purple)</option>
                <option value="emerald">Xanh lục (Emerald)</option>
              </select>
              <input
                type="number"
                min={1}
                max={100}
                value={newColWip}
                onChange={(e) => setNewColWip(e.target.value)}
                title="WIP Limit"
                placeholder="WIP"
                className="w-20 h-9 rounded-lg border border-[#e2e8f0] bg-[#fbfcfd] dark:border-[#1e293b] dark:bg-[#131b2e] px-2 text-xs text-[#0f172a] dark:text-[#f8fafc] focus:outline-hidden"
              />
              <button
                type="submit"
                className="h-9 px-3.5 rounded-lg bg-[#3f76ff] hover:bg-[#2b64f3] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                + Thêm cột
              </button>
            </form>

            <div className="divide-y divide-[#e2e8f0] dark:divide-[#1e293b] pt-2">
              {columns.map((col) => (
                <div key={col.id} className="py-3 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="w-3 h-3 rounded-full bg-[#3f76ff]" />
                    <span className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc]">
                      {col.title}
                    </span>
                    <span className="text-[10px] text-[#94a3b8] font-mono">
                      (WIP Limit: {col.wipLimit})
                    </span>
                  </div>

                  {columns.length > 2 && (
                    <button
                      onClick={() => deleteColumn(col.id)}
                      className="text-xs text-[#ef4444] hover:underline cursor-pointer"
                    >
                      Xoá cột
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'labels' && (
          <div className="p-6 rounded-xl border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#0c111d] shadow-2xs space-y-4">
            <h3 className="text-sm font-bold text-[#0f172a] dark:text-[#f8fafc]">
              Quản lý nhãn dán (Labels / Tags)
            </h3>
            <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
              Tạo và phân loại nhãn phân loại công việc theo chủ đề và công nghệ
            </p>

            <form onSubmit={handleAddLabel} className="flex items-center gap-2 pt-2">
              <input
                type="text"
                required
                value={newLabelName}
                onChange={(e) => setNewLabelName(e.target.value)}
                placeholder="Tên nhãn dán mới..."
                className="flex-1 h-9 rounded-lg border border-[#e2e8f0] bg-[#fbfcfd] dark:border-[#1e293b] dark:bg-[#131b2e] px-3 text-xs text-[#0f172a] dark:text-[#f8fafc] focus:border-[#3f76ff] focus:outline-hidden"
              />
              <input
                type="color"
                value={newLabelColor}
                onChange={(e) => setNewLabelColor(e.target.value)}
                className="w-10 h-9 p-0.5 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#131b2e] cursor-pointer"
                title="Chọn màu nhãn"
              />
              <button
                type="submit"
                className="h-9 px-4 rounded-lg bg-[#3f76ff] hover:bg-[#2b64f3] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                + Tạo nhãn
              </button>
            </form>

            <div className="flex flex-wrap gap-2 pt-3">
              {labels.map((lbl) => (
                <div
                  key={lbl.id}
                  className="group px-3 py-1 rounded-full border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#131b2e] flex items-center gap-2 text-xs font-medium text-[#0f172a] dark:text-[#f8fafc] shadow-2xs"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: lbl.color }}
                  />
                  <span>{lbl.name}</span>
                  <button
                    onClick={() => deleteLabel(lbl.id)}
                    className="opacity-0 group-hover:opacity-100 text-[#94a3b8] hover:text-[#ef4444] transition-opacity cursor-pointer text-xs"
                    title="Xoá nhãn"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'roles' && (
          <RolePermissionSettings />
        )}
      </div>
    </div>
  );
}

