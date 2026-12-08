import { useState, useEffect, useCallback } from 'react';
import { toast } from 'sonner';
import { useAuthContext } from 'app/contexts/auth/context';
import { useProject } from '../context/ProjectContext';
import { PROJECT_PERMISSION } from 'constants/projectPermissions';
import { getProjectRoles } from 'api/project-roles.api';
import {
  createProjectInvitationApi,
  getProjectInvitationsApi,
  getProjectMembersApi,
  leaveProjectApi,
  removeProjectMemberApi,
  resendProjectInvitationApi,
  revokeProjectInvitationApi,
  transferProjectOwnershipApi,
  updateProjectMemberRoleApi,
} from 'api/workspace.api';
import PlaneAvatar from './PlaneAvatar';
import { PlaneDropdown } from './PlaneDropdown';
import { PlaneConfirmModal } from './PlaneConfirmModal';

const STATUS_BADGE = {
  PENDING: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
  ACCEPTED: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
  DECLINED: 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300',
  REVOKED: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  EXPIRED: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
};

const STATUS_LABEL = {
  PENDING: 'Chờ xác nhận',
  ACCEPTED: 'Đã tham gia',
  DECLINED: 'Đã từ chối',
  REVOKED: 'Đã thu hồi',
  EXPIRED: 'Hết hạn',
};

const buildInviteLink = (token) =>
  `${window.location.origin}/projects/home?inviteToken=${encodeURIComponent(token)}`;

export default function ProjectMembersInvitations({ projectId, onLeftProject }) {
  const { user: authUser } = useAuthContext();
  const {
    hasProjectPermission,
    isProjectOwner,
    isProjectClosed,
    refreshMyProjectMembership,
  } = useProject();
  const currentUserId = authUser?.id || authUser?._id || '';

  const canListMembers = hasProjectPermission(PROJECT_PERMISSION.MEMBER_LIST);
  const canInviteMember =
    hasProjectPermission(PROJECT_PERMISSION.MEMBER_INVITE) && !isProjectClosed;
  const canAssignRole =
    hasProjectPermission(PROJECT_PERMISSION.MEMBER_ROLE_ASSIGN) && !isProjectClosed;
  const canRemoveMember =
    hasProjectPermission(PROJECT_PERMISSION.MEMBER_REMOVE) && !isProjectClosed;

  const [loading, setLoading] = useState(false);
  const [members, setMembers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [invitations, setInvitations] = useState([]);

  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRoleId, setInviteRoleId] = useState('');
  const [inviteHours, setInviteHours] = useState(72);
  const [latestToken, setLatestToken] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    try {
      const [memRes, roleRes, invRes] = await Promise.allSettled([
        canListMembers
          ? getProjectMembersApi(projectId, { skipToast: true })
          : Promise.resolve({ data: { data: { members: [] } } }),
        canInviteMember || canAssignRole
          ? getProjectRoles(projectId)
          : Promise.resolve({ data: { data: [] } }),
        canInviteMember
          ? getProjectInvitationsApi(projectId, { skipToast: true })
          : Promise.resolve({ data: { data: [] } }),
      ]);

      if (memRes.status === 'fulfilled') {
        const list = memRes.value?.data?.data?.members || [];
        setMembers(Array.isArray(list) ? list : []);
      }
      if (roleRes.status === 'fulfilled') {
        const list = roleRes.value?.data?.data || [];
        setRoles(Array.isArray(list) ? list : []);
        const defaultMember = list.find((r) => r.code === 'member') || list.find((r) => !r.isProtected);
        if (defaultMember) {
          setInviteRoleId((prev) => prev || defaultMember._id);
        }
      }
      if (invRes.status === 'fulfilled') {
        const list = invRes.value?.data?.data || [];
        setInvitations(Array.isArray(list) ? list : []);
      } else {
        setInvitations([]);
      }
    } finally {
      setLoading(false);
    }
  }, [projectId, canListMembers, canInviteMember, canAssignRole]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const assignableRoles = roles.filter((r) => !r.isProtected && r.baseRole !== 'OWNER');

  const handleChangeRole = async (userId, projectRoleId) => {
    if (!projectId || !projectRoleId || !canAssignRole) return;
    try {
      await updateProjectMemberRoleApi(projectId, userId, { projectRoleId });
      await loadData();
      await refreshMyProjectMembership();
    } catch {
      return;
    }
  };

  const [confirmState, setConfirmState] = useState(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  const runConfirmAction = async () => {
    if (!confirmState?.onConfirm) return;
    setConfirmLoading(true);
    try {
      await confirmState.onConfirm();
      setConfirmState(null);
    } finally {
      setConfirmLoading(false);
    }
  };

  const handleRemoveMember = (member) => {
    const memberLabel = member.displayName || member.email || member.userId;
    setConfirmState({
      title: 'Loại thành viên khỏi dự án',
      description: `Bạn có chắc chắn muốn loại "${memberLabel}" khỏi dự án này không?`,
      confirmText: 'Loại thành viên',
      tone: 'danger',
      onConfirm: async () => {
        try {
          const res = await removeProjectMemberApi(projectId, member.userId);
          const data = res?.data?.data;
          if (data?.affectedTaskCount > 0) {
            toast.warning(
              `Thành viên này còn ${data.affectedTaskCount} công việc chưa hoàn thành cần bàn giao lại (${data.taskHandlingStatus}).`,
            );
          }
          await loadData();
        } catch {
          return;
        }
      },
    });
  };

  const handleTransferOwnership = (member) => {
    const memberLabel = member.displayName || member.email || member.userId;
    setConfirmState({
      title: 'Chuyển quyền Chủ dự án (Owner)',
      description: `Chuyển quyền Chủ dự án (Owner) cho "${memberLabel}"? Bạn sẽ chuyển về vai trò Thành viên (Member).`,
      confirmText: 'Chuyển quyền Owner',
      tone: 'warning',
      onConfirm: async () => {
        try {
          await transferProjectOwnershipApi(projectId, member.userId);
          await loadData();
          await refreshMyProjectMembership();
        } catch {
          return;
        }
      },
    });
  };

  const handleLeaveProject = () => {
    setConfirmState({
      title: 'Rời khỏi dự án',
      description: 'Bạn có chắc chắn muốn rời khỏi dự án này không?',
      confirmText: 'Rời dự án',
      tone: 'danger',
      onConfirm: async () => {
        try {
          const res = await leaveProjectApi(projectId);
          const data = res?.data?.data;
          if (data?.affectedTaskCount > 0) {
            toast.warning(
              `Bạn còn ${data.affectedTaskCount} công việc chưa hoàn thành cần nhóm bàn giao lại.`,
            );
          }
          if (onLeftProject) onLeftProject();
        } catch {
          return;
        }
      },
    });
  };

  const handleCreateInvitation = async (e) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setSubmitting(true);
    setLatestToken('');
    try {
      const res = await createProjectInvitationApi(projectId, {
        email: inviteEmail.trim(),
        projectRoleId: inviteRoleId || undefined,
        expiresInHours: Number(inviteHours) || 72,
      });
      const created = res?.data?.data;
      if (created?.token) {
        setLatestToken(created.token);
      }
      setInviteEmail('');
      await loadData();
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendInvitation = async (invId) => {
    try {
      const res = await resendProjectInvitationApi(projectId, invId);
      const updated = res?.data?.data;
      if (updated?.token) {
        setLatestToken(updated.token);
      }
      await loadData();
    } catch {
      return;
    }
  };

  const handleRevokeInvitation = (invId) => {
    setConfirmState({
      title: 'Thu hồi lời mời',
      description: 'Bạn có chắc chắn muốn thu hồi lời mời tham gia dự án này không?',
      confirmText: 'Thu hồi',
      tone: 'danger',
      onConfirm: async () => {
        try {
          await revokeProjectInvitationApi(projectId, invId);
          await loadData();
        } catch {
          return;
        }
      },
    });
  };

  if (!projectId) {
    return (
      <div className="p-6 rounded-xl border border-dashed border-[#cbd5e1] dark:border-[#1e293b] text-center text-xs text-[#64748b]">
        Hãy chọn hoặc tạo một dự án trên hệ thống để quản lý thành viên và lời mời.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="p-6 rounded-xl border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#0c111d] shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
          <div>
            <h3 className="text-sm font-bold text-[#0f172a] dark:text-[#f8fafc]">
              Thành viên dự án ({members.length})
            </h3>
            <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-0.5">
              Quản lý vai trò theo dự án, chuyển quyền Owner, loại thành viên hoặc rời dự án
            </p>
          </div>

          <div className="flex items-center gap-2">
            {!isProjectOwner && (
              <button
                type="button"
                onClick={handleLeaveProject}
                className="h-8 px-3 rounded-lg border border-red-200 dark:border-red-900/50 hover:bg-red-50 dark:hover:bg-red-900/20 text-red-600 text-xs font-semibold cursor-pointer"
              >
                Rời dự án
              </button>
            )}
            {canInviteMember && (
              <button
                type="button"
                onClick={() => {
                  setLatestToken('');
                  setIsInviteOpen(true);
                }}
                className="h-8 px-3 rounded-lg bg-[#3f76ff] hover:bg-[#2b64f3] text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                + Mời thành viên
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="text-xs text-[#64748b] py-6 text-center">Đang tải danh sách thành viên...</div>
        ) : (
          <div className="divide-y divide-[#e2e8f0] dark:divide-[#1e293b]">
            {members.map((m) => {
              const isMe = m.userId === currentUserId;
              const isOwner = m.role === 'OWNER';
              return (
                <div
                  key={m.userId}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <PlaneAvatar
                      name={m.displayName || m.email || m.userId}
                      size="w-8 h-8"
                      textSize="text-xs"
                    />
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h4 className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc]">
                          {m.displayName || m.userId}
                        </h4>
                        {isMe && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#3f76ff]/10 text-[#3f76ff] font-semibold">
                            Bạn
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                        {m.email || m.userId}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {isOwner ? (
                      <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                        {m.roleName || 'Chủ dự án (Owner)'}
                      </span>
                    ) : (
                      <>
                        {canAssignRole ? (
                          <PlaneDropdown
                            value={m.projectRoleId || ''}
                            onChange={(val) => handleChangeRole(m.userId, val)}
                            variant="select"
                            showSearch={false}
                            align="right"
                            className="min-w-[140px]"
                            dropdownWidth="w-48"
                            triggerClassName="h-8 py-1 rounded-lg"
                            placeholder="Chọn vai trò"
                            options={assignableRoles.map((r) => ({
                              value: r._id,
                              label: r.name,
                              badge: r.code,
                            }))}
                          />
                        ) : (
                          <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#f1f5f9] text-[#475569] dark:bg-[#1e293b] dark:text-[#cbd5e1]">
                            {m.roleName || m.role}
                          </span>
                        )}
                        {isProjectOwner && !isProjectClosed && (
                          <button
                            type="button"
                            onClick={() => handleTransferOwnership(m)}
                            className="h-8 px-2.5 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b] text-[11px] font-semibold text-[#0f172a] dark:text-[#f8fafc] cursor-pointer"
                          >
                            Chuyển Owner
                          </button>
                        )}
                        {canRemoveMember && !isMe && (
                          <button
                            type="button"
                            onClick={() => handleRemoveMember(m)}
                            className="h-8 px-2.5 rounded-lg border border-red-200 dark:border-red-900/50 hover:bg-red-50 dark:hover:bg-red-900/20 text-[11px] font-semibold text-red-600 cursor-pointer"
                          >
                            Loại
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {canInviteMember && (
        <div className="p-6 rounded-xl border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#0c111d] shadow-2xs space-y-4">
          <div>
            <h3 className="text-sm font-bold text-[#0f172a] dark:text-[#f8fafc]">
              Lời mời tham gia dự án ({invitations.length})
            </h3>
            <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-0.5">
              Các lời mời quá hạn được tự động chuyển sang trạng thái EXPIRED khi tải danh sách
            </p>
          </div>

          {latestToken && (
            <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-xs flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <span className="font-semibold text-blue-800 dark:text-blue-200">
                  Đã gửi lời mời! Bạn cũng có thể chia sẻ trực tiếp liên kết tham gia:{' '}
                </span>
                <span
                  onClick={() => {
                    navigator.clipboard?.writeText(buildInviteLink(latestToken));
                    toast.success('Đã sao chép liên kết mời');
                  }}
                  title="Bấm để sao chép liên kết mời"
                  className="font-mono text-[11px] font-semibold text-[#3f76ff] break-all cursor-pointer hover:underline"
                >
                  {buildInviteLink(latestToken)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(buildInviteLink(latestToken));
                  toast.success('Đã sao chép liên kết mời');
                }}
                className="px-2.5 py-1 rounded bg-[#3f76ff] text-white text-[11px] font-semibold cursor-pointer shrink-0"
              >
                Sao chép link
              </button>
            </div>
          )}

          {invitations.length === 0 ? (
            <div className="text-xs text-[#64748b] py-4 text-center">
              Chưa có lời mời nào trong dự án này.
            </div>
          ) : (
            <div className="divide-y divide-[#e2e8f0] dark:divide-[#1e293b]">
              {invitations.map((inv) => (
                <div
                  key={inv._id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#0f172a] dark:text-[#f8fafc]">
                        {inv.email}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          STATUS_BADGE[inv.status] || STATUS_BADGE.PENDING
                        }`}
                      >
                        {STATUS_LABEL[inv.status] || inv.status}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8] mt-0.5">
                      Vai trò: {inv.role} · Hết hạn:{' '}
                      {inv.expiresAt ? new Date(inv.expiresAt).toLocaleString('vi-VN') : '-'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {inv.status === 'PENDING' && inv.token && (
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(buildInviteLink(inv.token));
                          toast.success('Đã sao chép liên kết mời');
                        }}
                        title="Bấm để sao chép liên kết mời"
                        className="h-7 px-2.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/30 hover:bg-blue-100 dark:hover:bg-blue-900/40 text-[11px] font-semibold text-[#3f76ff] cursor-pointer"
                      >
                        Sao chép link
                      </button>
                    )}
                    {(inv.status === 'PENDING' ||
                      inv.status === 'EXPIRED' ||
                      inv.status === 'DECLINED') && (
                      <button
                        type="button"
                        onClick={() => handleResendInvitation(inv._id)}
                        className="h-7 px-2.5 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b] text-[11px] font-semibold cursor-pointer"
                      >
                        Gửi lại
                      </button>
                    )}
                    {inv.status === 'PENDING' && (
                      <button
                        type="button"
                        onClick={() => handleRevokeInvitation(inv._id)}
                        className="h-7 px-2.5 rounded-lg border border-red-200 dark:border-red-900/50 hover:bg-red-50 text-[11px] font-semibold text-red-600 cursor-pointer"
                      >
                        Thu hồi
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {canInviteMember && isInviteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <form
            onSubmit={handleCreateInvitation}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0c111d] border border-[#e2e8f0] dark:border-[#1e293b] p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#e2e8f0] dark:border-[#1e293b]">
              <h4 className="text-sm font-bold text-[#0f172a] dark:text-[#f8fafc]">
                Mời thành viên vào dự án qua Email
              </h4>
              <button
                type="button"
                onClick={() => setIsInviteOpen(false)}
                className="text-[#64748b] hover:text-[#0f172a] dark:hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div>
              <label className="text-xs font-semibold block mb-1">Địa chỉ email *</label>
              <input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="thanhvien@ptit.edu.vn"
                className="w-full h-9 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-[#fbfcfd] dark:bg-[#131b2e] px-3 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold block mb-1">Vai trò trong dự án</label>
                <PlaneDropdown
                  value={inviteRoleId}
                  onChange={setInviteRoleId}
                  variant="select"
                  showSearch={false}
                  dropdownWidth="w-full min-w-[180px]"
                  triggerClassName="h-9 py-1.5 rounded-lg"
                  placeholder="Chọn vai trò"
                  options={assignableRoles.map((r) => ({
                    value: r._id,
                    label: r.name,
                    badge: r.code,
                  }))}
                />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">Hiệu lực (giờ)</label>
                <input
                  type="number"
                  min={1}
                  max={720}
                  value={inviteHours}
                  onChange={(e) => setInviteHours(e.target.value)}
                  className="w-full h-9 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-[#fbfcfd] dark:bg-[#131b2e] px-3 text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#e2e8f0] dark:border-[#1e293b]">
              <button
                type="button"
                onClick={() => setIsInviteOpen(false)}
                className="px-3 py-1.5 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] text-xs font-semibold cursor-pointer"
              >
                Đóng
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-1.5 rounded-lg bg-[#3f76ff] hover:bg-[#2b64f3] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
              >
                {submitting ? 'Đang gửi...' : 'Gửi lời mời'}
              </button>
            </div>
          </form>
        </div>
      )}

      <PlaneConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title}
        description={confirmState?.description}
        confirmText={confirmState?.confirmText}
        tone={confirmState?.tone}
        loading={confirmLoading}
        onConfirm={runConfirmAction}
        onClose={() => setConfirmState(null)}
      />
    </div>
  );
}

