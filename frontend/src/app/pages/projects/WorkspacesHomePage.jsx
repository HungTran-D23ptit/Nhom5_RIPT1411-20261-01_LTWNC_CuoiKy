import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import {
  MagnifyingGlassIcon,
  PlusIcon,
  FolderIcon,
  BuildingOffice2Icon,
  PencilSquareIcon,
  EnvelopeOpenIcon,
  Cog6ToothIcon,
  Squares2X2Icon,
  CheckIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import {
  acceptProjectInvitationApi,
  createProjectApi,
  createWorkspaceApi,
  declineProjectInvitationApi,
  getMyPendingInvitationsApi,
  getWorkspaceHomeApi,
  updateWorkspaceApi,
} from 'api/workspace.api';
import { useAuthContext } from 'app/contexts/auth/context';
import { useProject } from './context/ProjectContext';
import { PlaneDropdown } from './components/PlaneDropdown';

export default function WorkspacesHomePage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { logout } = useAuthContext();
  const { setActiveProjectId, refreshWorkspaceData } = useProject();

  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [workspaces, setWorkspaces] = useState([]);
  const [projects, setProjects] = useState([]);
  const [pendingInvitations, setPendingInvitations] = useState([]);
  const [actingInviteId, setActingInviteId] = useState('');
  const [inviteBannerError, setInviteBannerError] = useState('');
  const [inviteBannerToken, setInviteBannerToken] = useState('');
  const processedTokenRef = useRef('');
  const [summary, setSummary] = useState({
    workspaceCount: 0,
    projectCount: 0,
    activeProjects: 0,
    closedProjects: 0,
  });

  const [wsModalOpen, setWsModalOpen] = useState(false);
  const [editingWs, setEditingWs] = useState(null);
  const [wsName, setWsName] = useState('');
  const [wsSlug, setWsSlug] = useState('');
  const [wsDesc, setWsDesc] = useState('');

  const [projModalOpen, setProjModalOpen] = useState(false);
  const [projWorkspaceId, setProjWorkspaceId] = useState('');
  const [projName, setProjName] = useState('');
  const [projIdentifier, setProjIdentifier] = useState('');
  const [projDesc, setProjDesc] = useState('');

  const [submitting, setSubmitting] = useState(false);

  const loadHome = useCallback(async (keyword = '') => {
    setLoading(true);
    try {
      const [res, invRes] = await Promise.all([
        getWorkspaceHomeApi(keyword, { skipToast: true }),
        getMyPendingInvitationsApi({ skipToast: true }).catch(() => null),
      ]);
      const data = res?.data?.data || res?.data || {};
      const wsList = Array.isArray(data.workspaces) ? data.workspaces : [];
      const projList = Array.isArray(data.projects) ? data.projects : [];
      const invList = Array.isArray(invRes?.data?.data) ? invRes.data.data : [];
      setWorkspaces(wsList);
      setProjects(projList);
      setPendingInvitations(invList);
      setSummary(
        data.summary || {
          workspaceCount: wsList.length,
          projectCount: projList.length,
          activeProjects: projList.filter((p) => p.status === 'ACTIVE').length,
          closedProjects: projList.filter((p) => p.status === 'CLOSED').length,
        },
      );
      if (wsList.length > 0) {
        setProjWorkspaceId((prev) => prev || wsList[0]._id);
      }
    } catch {
      setWorkspaces([]);
      setProjects([]);
      setPendingInvitations([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const tokenFromUrl = searchParams.get('inviteToken')?.trim();
    if (!tokenFromUrl || processedTokenRef.current === tokenFromUrl) return;
    processedTokenRef.current = tokenFromUrl;

    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('inviteToken');
    setSearchParams(nextParams, { replace: true });

    (async () => {
      setSubmitting(true);
      setInviteBannerError('');
      setInviteBannerToken('');
      try {
        const res = await acceptProjectInvitationApi(tokenFromUrl);
        const accepted = res?.data?.data;
        await Promise.all([loadHome(''), refreshWorkspaceData()]);
        if (accepted?.projectId) {
          setActiveProjectId(accepted.projectId);
          navigate('/projects/kanban');
        }
      } catch (err) {
        const msg =
          err?.message ||
          err?.response?.data?.message ||
          'Không thể chấp nhận lời mời. Liên kết có thể đã hết hạn hoặc thuộc email khác.';
        setInviteBannerError(msg);
        setInviteBannerToken(tokenFromUrl);
      } finally {
        setSubmitting(false);
      }
    })();
  }, [
    searchParams,
    setSearchParams,
    loadHome,
    refreshWorkspaceData,
    setActiveProjectId,
    navigate,
  ]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadHome(search.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [search, loadHome]);

  const openCreateWorkspace = () => {
    setEditingWs(null);
    setWsName('');
    setWsSlug('');
    setWsDesc('');
    setWsModalOpen(true);
  };

  const openEditWorkspace = (ws) => {
    setEditingWs(ws);
    setWsName(ws.name || '');
    setWsSlug(ws.slug || '');
    setWsDesc(ws.description || '');
    setWsModalOpen(true);
  };

  const handleSaveWorkspace = async (e) => {
    e.preventDefault();
    if (!wsName.trim()) return;
    setSubmitting(true);
    try {
      if (editingWs) {
        await updateWorkspaceApi(editingWs._id, {
          name: wsName.trim(),
          description: wsDesc.trim(),
        });
      } else {
        await createWorkspaceApi({
          name: wsName.trim(),
          slug: wsSlug.trim() || undefined,
          description: wsDesc.trim() || undefined,
        });
      }
      setWsModalOpen(false);
      await loadHome(search.trim());
      await refreshWorkspaceData();
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateProject = async (e) => {
    e.preventDefault();
    if (!projWorkspaceId || !projName.trim() || !projIdentifier.trim()) return;
    setSubmitting(true);
    try {
      const res = await createProjectApi({
        workspaceId: projWorkspaceId,
        name: projName.trim(),
        identifier: projIdentifier.trim().toUpperCase(),
        description: projDesc.trim() || undefined,
      });
      const created = res?.data?.data;
      if (created?._id) {
        setActiveProjectId(created._id);
      }
      setProjModalOpen(false);
      setProjName('');
      setProjIdentifier('');
      setProjDesc('');
      await loadHome(search.trim());
      await refreshWorkspaceData();
    } finally {
      setSubmitting(false);
    }
  };

  const handleAcceptPendingInvitation = async (invitation) => {
    setActingInviteId(invitation._id);
    try {
      const res = await acceptProjectInvitationApi(invitation.token);
      const accepted = res?.data?.data;
      await Promise.all([loadHome(search.trim()), refreshWorkspaceData()]);
      if (accepted?.projectId) {
        setActiveProjectId(accepted.projectId);
        navigate('/projects/kanban');
      }
    } catch {
      return;
    } finally {
      setActingInviteId('');
    }
  };

  const handleDeclinePendingInvitation = async (invitation) => {
    setActingInviteId(invitation._id);
    try {
      await declineProjectInvitationApi(invitation._id);
      setPendingInvitations((prev) =>
        prev.filter((item) => item._id !== invitation._id),
      );
    } catch {
      return;
    } finally {
      setActingInviteId('');
    }
  };

  const handleSwitchAccountForInvite = async () => {
    const target = inviteBannerToken
      ? `/projects/home?inviteToken=${encodeURIComponent(inviteBannerToken)}`
      : '/projects/home';
    try {
      await logout();
    } catch {
      toast.error('Không thể đăng xuất, vui lòng thử lại');
      return;
    }
    navigate(`/login?redirect=${encodeURIComponent(target)}`, { replace: true });
  };

  const handleSelectProject = (project, targetPath) => {
    setActiveProjectId(project._id);
    navigate(targetPath);
  };

  return (
    <div className="h-full overflow-y-auto bg-[#f8fafc] dark:bg-[#0c111d] p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-[#0f172a] dark:text-[#f8fafc]">
              Trang chủ Không gian làm việc & Dự án
            </h1>
            <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-1">
              Tổng hợp workspace, dự án và tiến độ theo quyền của bạn
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openCreateWorkspace}
              className="h-9 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#131b2e] hover:bg-[#f1f5f9] text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] flex items-center gap-1.5 cursor-pointer"
            >
              <PlusIcon className="w-4 h-4 text-[#3f76ff]" />
              <span>Tạo Workspace</span>
            </button>
            <button
              type="button"
              disabled={workspaces.length === 0}
              onClick={() => setProjModalOpen(true)}
              className="h-9 px-3.5 rounded-lg bg-[#3f76ff] hover:bg-[#2b64f3] disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <PlusIcon className="w-4 h-4" />
              <span>Tạo Dự án</span>
            </button>
          </div>
        </div>

        {inviteBannerError && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/90 dark:border-amber-800/70 dark:bg-amber-950/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-amber-900 dark:text-amber-100 leading-relaxed">
              <p className="font-bold">Không thể chấp nhận lời mời</p>
              <p className="mt-0.5">{inviteBannerError}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {inviteBannerToken && (
                <button
                  type="button"
                  onClick={handleSwitchAccountForInvite}
                  className="h-8 px-3 rounded-lg bg-[#3f76ff] hover:bg-[#2b64f3] text-white text-xs font-semibold cursor-pointer"
                >
                  Đăng xuất &amp; đổi tài khoản
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setInviteBannerError('');
                  setInviteBannerToken('');
                }}
                className="h-8 px-2.5 rounded-lg border border-amber-300 dark:border-amber-700 text-xs font-semibold text-amber-900 dark:text-amber-100 cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        )}

        {pendingInvitations.length > 0 && (
          <div className="rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/60 dark:bg-blue-950/25 p-5 space-y-3">
            <div className="flex items-center gap-2">
              <EnvelopeOpenIcon className="w-4 h-4 text-[#3f76ff]" />
              <h2 className="text-sm font-bold text-[#0f172a] dark:text-[#f8fafc]">
                Lời mời tham gia dự án đang chờ ({pendingInvitations.length})
              </h2>
            </div>

            <div className="space-y-2.5">
              {pendingInvitations.map((inv) => {
                const isBusy = actingInviteId === inv._id;
                return (
                  <div
                    key={inv._id}
                    className="rounded-xl border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#131b2e] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {inv.projectIdentifier && (
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[#3f76ff]/10 text-[#3f76ff]">
                            {inv.projectIdentifier}
                          </span>
                        )}
                        <span className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc]">
                          {inv.projectName}
                        </span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">
                          {inv.roleName || inv.role}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                        {inv.inviterName ? `Người mời: ${inv.inviterName} · ` : ''}
                        Hết hạn:{' '}
                        {inv.expiresAt
                          ? new Date(inv.expiresAt).toLocaleString('vi-VN')
                          : '-'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={Boolean(actingInviteId)}
                        onClick={() => handleDeclinePendingInvitation(inv)}
                        className="h-8 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#0c111d] hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b] text-xs font-semibold text-[#64748b] dark:text-[#cbd5e1] disabled:opacity-50 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <XMarkIcon className="w-3.5 h-3.5" />
                        <span>Từ chối</span>
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(actingInviteId)}
                        onClick={() => handleAcceptPendingInvitation(inv)}
                        className="h-8 px-3.5 rounded-lg bg-[#3f76ff] hover:bg-[#2b64f3] text-white text-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1 cursor-pointer shadow-2xs"
                      >
                        <CheckIcon className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>{isBusy ? 'Đang xử lý...' : 'Chấp nhận'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Workspaces', value: summary.workspaceCount, accent: 'text-[#3f76ff]' },
            { label: 'Tổng dự án', value: summary.projectCount, accent: 'text-[#0f172a] dark:text-white' },
            { label: 'Đang hoạt động', value: summary.activeProjects, accent: 'text-emerald-600' },
            { label: 'Đã đóng (Chỉ đọc)', value: summary.closedProjects, accent: 'text-amber-600' },
          ].map((item) => (
            <div
              key={item.label}
              className="p-4 rounded-xl border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#131b2e]"
            >
              <div className="text-xs text-[#64748b] dark:text-[#94a3b8]">{item.label}</div>
              <div className={`text-2xl font-bold mt-1 ${item.accent}`}>{item.value}</div>
            </div>
          ))}
        </div>

        <div className="relative max-w-md">
          <MagnifyingGlassIcon className="w-4 h-4 text-[#94a3b8] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm kiếm workspace và dự án theo tên hoặc mã..."
            className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#131b2e] text-xs text-[#0f172a] dark:text-[#f8fafc] focus:border-[#3f76ff] focus:outline-hidden"
          />
        </div>

        <div className="space-y-3">
          <h2 className="text-sm font-bold text-[#0f172a] dark:text-[#f8fafc] flex items-center gap-2">
            <BuildingOffice2Icon className="w-4 h-4 text-[#3f76ff]" />
            <span>Không gian làm việc ({workspaces.length})</span>
          </h2>

          {loading ? (
            <div className="text-xs text-[#64748b] py-6">Đang tải dữ liệu...</div>
          ) : workspaces.length === 0 ? (
            <div className="p-6 rounded-xl border border-dashed border-[#cbd5e1] dark:border-[#1e293b] text-center text-xs text-[#64748b]">
              Chưa có workspace nào. Nhấn &quot;Tạo Workspace&quot; để bắt đầu.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {workspaces.map((ws) => (
                <div
                  key={ws._id}
                  className="p-4 rounded-xl border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#131b2e] flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-[#0f172a] dark:text-[#f8fafc]">
                          {ws.name}
                        </h3>
                        <span className="text-[11px] font-mono text-[#64748b]">
                          /{ws.slug}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => openEditWorkspace(ws)}
                        className="p-1.5 rounded-lg hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b] text-[#64748b] cursor-pointer"
                        title="Cập nhật workspace"
                      >
                        <PencilSquareIcon className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-2 line-clamp-2">
                      {ws.description || 'Không có mô tả'}
                    </p>
                  </div>
                  <div className="text-[11px] text-[#64748b] flex items-center justify-between pt-2 border-t border-[#e2e8f0] dark:border-[#1e293b]">
                    <span>{(ws.memberIds || []).length} thành viên</span>
                    <button
                      type="button"
                      onClick={() => {
                        setProjWorkspaceId(ws._id);
                        setProjModalOpen(true);
                      }}
                      className="text-[#3f76ff] font-semibold hover:underline cursor-pointer"
                    >
                      + Thêm dự án
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-3">
          <h2 className="text-sm font-bold text-[#0f172a] dark:text-[#f8fafc] flex items-center gap-2">
            <FolderIcon className="w-4 h-4 text-[#3f76ff]" />
            <span>Dự án của bạn ({projects.length})</span>
          </h2>

          {projects.length === 0 ? (
            <div className="p-6 rounded-xl border border-dashed border-[#cbd5e1] dark:border-[#1e293b] text-center text-xs text-[#64748b]">
              Chưa có dự án nào phù hợp. Hãy tạo dự án mới hoặc chấp nhận lời mời tham gia dự án.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {projects.map((proj) => {
                const rate = proj.progress?.completionRate ?? 0;
                return (
                  <div
                    key={proj._id}
                    className="p-4 rounded-xl border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#131b2e] flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-[#3f76ff]/10 text-[#3f76ff]">
                          {proj.identifier}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              proj.status === 'CLOSED'
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                                : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                            }`}
                          >
                            {proj.status === 'CLOSED' ? 'CHỈ ĐỌC' : 'HOẠT ĐỘNG'}
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#f1f5f9] dark:bg-[#1e293b] text-[#475569] dark:text-[#cbd5e1]">
                            {proj.myRole}
                          </span>
                        </div>
                      </div>

                      <h3 className="text-sm font-bold text-[#0f172a] dark:text-[#f8fafc]">
                        {proj.name}
                      </h3>
                      <p className="text-xs text-[#64748b] dark:text-[#94a3b8] line-clamp-2">
                        {proj.description || 'Chưa có mô tả dự án'}
                      </p>

                      <div className="pt-2 space-y-1">
                        <div className="flex items-center justify-between text-[11px] text-[#64748b]">
                          <span>
                            Tiến độ: {proj.progress?.doneTasks ?? 0}/
                            {proj.progress?.totalTasks ?? 0} công việc
                          </span>
                          <span className="font-bold text-[#0f172a] dark:text-white">
                            {rate}%
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-[#e2e8f0] dark:bg-[#1e293b] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#3f76ff]"
                            style={{ width: `${rate}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-[#94a3b8] pt-1">
                          <span>{proj.memberCount ?? 1} thành viên</span>
                          <span>Board: {proj.boardInitStatus || 'READY'}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-3 border-t border-[#e2e8f0] dark:border-[#1e293b]">
                      <button
                        type="button"
                        onClick={() => handleSelectProject(proj, '/projects/kanban')}
                        className="flex-1 h-8 rounded-lg bg-[#3f76ff] hover:bg-[#2b64f3] text-white text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Squares2X2Icon className="w-3.5 h-3.5" />
                        <span>Mở bảng</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSelectProject(proj, '/projects/settings')}
                        className="h-8 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b] text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] flex items-center gap-1 cursor-pointer"
                      >
                        <Cog6ToothIcon className="w-3.5 h-3.5" />
                        <span>Cài đặt</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {wsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <form
            onSubmit={handleSaveWorkspace}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0c111d] border border-[#e2e8f0] dark:border-[#1e293b] p-6 shadow-2xl space-y-4"
          >
            <h3 className="text-sm font-bold text-[#0f172a] dark:text-[#f8fafc]">
              {editingWs ? 'Cập nhật Workspace' : 'Tạo Workspace mới'}
            </h3>
            <div>
              <label className="text-xs font-semibold block mb-1">Tên workspace *</label>
              <input
                type="text"
                required
                value={wsName}
                onChange={(e) => setWsName(e.target.value)}
                placeholder="PTIT Workspace"
                className="w-full h-9 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-[#fbfcfd] dark:bg-[#131b2e] px-3 text-xs"
              />
            </div>
            {!editingWs && (
              <div>
                <label className="text-xs font-semibold block mb-1">Slug (tùy chọn)</label>
                <input
                  type="text"
                  value={wsSlug}
                  onChange={(e) => setWsSlug(e.target.value)}
                  placeholder="ptit-workspace"
                  className="w-full h-9 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-[#fbfcfd] dark:bg-[#131b2e] px-3 text-xs"
                />
              </div>
            )}
            <div>
              <label className="text-xs font-semibold block mb-1">Mô tả</label>
              <textarea
                value={wsDesc}
                onChange={(e) => setWsDesc(e.target.value)}
                className="w-full h-20 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-[#fbfcfd] dark:bg-[#131b2e] p-2.5 text-xs resize-none"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setWsModalOpen(false)}
                className="px-3 py-1.5 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] text-xs font-semibold cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-1.5 rounded-lg bg-[#3f76ff] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {submitting ? 'Đang lưu...' : editingWs ? 'Lưu thay đổi' : 'Tạo mới'}
              </button>
            </div>
          </form>
        </div>
      )}

      {projModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <form
            onSubmit={handleCreateProject}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0c111d] border border-[#e2e8f0] dark:border-[#1e293b] p-6 shadow-2xl space-y-4"
          >
            <h3 className="text-sm font-bold text-[#0f172a] dark:text-[#f8fafc]">
              Tạo Dự án mới (tự khởi tạo bảng Kanban mặc định)
            </h3>
            <div>
              <label className="text-xs font-semibold block mb-1">Workspace *</label>
              <PlaneDropdown
                value={projWorkspaceId}
                onChange={setProjWorkspaceId}
                variant="select"
                placeholder="Chọn workspace..."
                searchPlaceholder="Tìm workspace..."
                dropdownWidth="w-full"
                triggerClassName="h-9 py-1.5 rounded-lg"
                options={workspaces.map((ws) => ({
                  value: ws._id,
                  label: ws.name,
                  sublabel: `/${ws.slug}`,
                }))}
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="text-xs font-semibold block mb-1">Tên dự án *</label>
                <input
                  type="text"
                  required
                  value={projName}
                  onChange={(e) => setProjName(e.target.value)}
                  placeholder="Hệ thống Kanban PTIT"
                  className="w-full h-9 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-[#fbfcfd] dark:bg-[#131b2e] px-3 text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">Mã dự án *</label>
                <input
                  type="text"
                  required
                  maxLength={16}
                  value={projIdentifier}
                  onChange={(e) => setProjIdentifier(e.target.value.toUpperCase())}
                  placeholder="PLN"
                  className="w-full h-9 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-[#fbfcfd] dark:bg-[#131b2e] px-3 text-xs font-mono uppercase"
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">Mô tả dự án</label>
              <textarea
                value={projDesc}
                onChange={(e) => setProjDesc(e.target.value)}
                className="w-full h-20 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-[#fbfcfd] dark:bg-[#131b2e] p-2.5 text-xs resize-none"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setProjModalOpen(false)}
                className="px-3 py-1.5 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] text-xs font-semibold cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-1.5 rounded-lg bg-[#3f76ff] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {submitting ? 'Đang khởi tạo...' : 'Tạo dự án'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

