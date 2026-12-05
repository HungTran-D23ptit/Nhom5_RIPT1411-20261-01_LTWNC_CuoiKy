import { useState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { useAuthContext } from "app/contexts/auth/context";
import { useThemeContext } from "app/contexts/theme/context";
import {
  getProfileApi,
  updateProfileApi,
  uploadAvatarApi,
  changePasswordApi,
} from "api/auth";
import {
  getMyPreferencesApi,
  updateMyPreferencesApi,
} from "api/workspace.api";
import PlaneAvatar from "./components/PlaneAvatar";
import { PlaneDropdown } from "./components/PlaneDropdown";

export default function ProfilePage() {
  const { user: authUser, logout } = useAuthContext();
  const { setThemeMode } = useThemeContext();
  const fileInputRef = useRef(null);

  const [activeTab, setActiveTab] = useState("info");
  const [isLoading, setIsLoading] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isSavingPrefs, setIsSavingPrefs] = useState(false);
  const [profileMessage, setProfileMessage] = useState({ type: "", text: "" });
  const [passwordMessage, setPasswordMessage] = useState({ type: "", text: "" });
  const [prefMessage, setPrefMessage] = useState({ type: "", text: "" });

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phoneNumber: "",
    role: "",
    avatar: "",
  });

  const [preferences, setPreferences] = useState({
    theme: "light",
    language: "vi",
    defaultView: "kanban",
    emailNotifications: true,
    inAppNotifications: true,
  });

  const [passwordData, setPasswordData] = useState({
    oldPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  useEffect(() => {
    const fetchProfileAndPrefs = async () => {
      try {
        setIsLoading(true);
        const [profileRes, prefRes] = await Promise.allSettled([
          getProfileApi(),
          getMyPreferencesApi({ skipToast: true }),
        ]);

        if (profileRes.status === "fulfilled") {
          const data = profileRes.value.data?.data || profileRes.value.data;
          if (data) {
            const resolvedName =
              data.name ||
              [data.firstName, data.lastName].filter(Boolean).join(" ").trim() ||
              data.firstName ||
              "";
            setFormData({
              name: resolvedName,
              email: data.email || "",
              phoneNumber: data.phoneNumber || "",
              role: data.role || authUser?.role || "member",
              avatar: data.avatar || "",
            });
          }
        } else if (authUser) {
          const resolvedName =
            authUser.name ||
            [authUser.firstName, authUser.lastName].filter(Boolean).join(" ").trim() ||
            authUser.firstName ||
            "";
          setFormData({
            name: resolvedName,
            email: authUser.email || "",
            phoneNumber: authUser.phoneNumber || "",
            role: authUser.role || "member",
            avatar: authUser.avatar || "",
          });
        }

        if (prefRes.status === "fulfilled") {
          const prefData = prefRes.value.data?.data || prefRes.value.data;
          if (prefData) {
            setPreferences({
              theme: prefData.theme || "light",
              language: prefData.language || "vi",
              defaultView: prefData.defaultView || "kanban",
              emailNotifications: prefData.emailNotifications ?? true,
              inAppNotifications: prefData.inAppNotifications ?? true,
            });
          }
        }
      } finally {
        setIsLoading(false);
      }
    };

    fetchProfileAndPrefs();
  }, [authUser]);

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setProfileMessage({ type: "", text: "" });

    try {
      setIsLoading(true);
      const parts = formData.name.trim().split(/\s+/);
      const firstName = parts[0] || "";
      const lastName = parts.slice(1).join(" ");
      const res = await updateProfileApi({
        firstName,
        lastName,
        phoneNumber: formData.phoneNumber || undefined,
      });

      const updated = res.data?.data || res.data;
      setProfileMessage({
        type: "success",
        text: res.data?.message || "Cập nhật thông tin cá nhân thành công!",
      });

      if (updated) {
        const resolvedName =
          updated.name ||
          [updated.firstName, updated.lastName].filter(Boolean).join(" ").trim();
        setFormData((prev) => ({
          ...prev,
          name: resolvedName || prev.name,
          avatar: updated.avatar ?? prev.avatar,
        }));
      }
    } catch (err) {
      const errMsg =
        err?.message || "Cập nhật thông tin thất bại.";
      setProfileMessage({
        type: "error",
        text: Array.isArray(errMsg) ? errMsg.join(", ") : errMsg,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleAvatarSelected = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Kích thước ảnh đại diện tối đa là 5MB");
      return;
    }

    try {
      setIsUploadingAvatar(true);
      const res = await uploadAvatarApi(file);
      const updated = res.data?.data || res.data;
      if (updated?.avatar) {
        setFormData((prev) => ({ ...prev, avatar: updated.avatar }));
      }
      setProfileMessage({
        type: "success",
        text: res.data?.message || "Cập nhật ảnh đại diện thành công!",
      });
    } catch (err) {
      setProfileMessage({
        type: "error",
        text: err?.message || "Tải lên ảnh đại diện thất bại.",
      });
    } finally {
      setIsUploadingAvatar(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleSavePreferences = async (e) => {
    e.preventDefault();
    setPrefMessage({ type: "", text: "" });
    try {
      setIsSavingPrefs(true);
      const res = await updateMyPreferencesApi(preferences);
      if (preferences.theme === "light" || preferences.theme === "dark" || preferences.theme === "system") {
        setThemeMode(preferences.theme);
      }
      setPrefMessage({
        type: "success",
        text: res.data?.message || "Đã lưu tùy chọn cá nhân thành công!",
      });
    } catch (err) {
      setPrefMessage({
        type: "error",
        text: err?.message || "Lưu tùy chọn cá nhân thất bại.",
      });
    } finally {
      setIsSavingPrefs(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPasswordMessage({ type: "", text: "" });

    if (!passwordData.oldPassword || !passwordData.newPassword) {
      const msg = "Vui lòng nhập đầy đủ mật khẩu cũ và mới.";
      toast.error(msg);
      setPasswordMessage({ type: "error", text: msg });
      return;
    }

    if (passwordData.newPassword.length < 6) {
      const msg = "Mật khẩu mới phải có tối thiểu 6 ký tự.";
      toast.error(msg);
      setPasswordMessage({ type: "error", text: msg });
      return;
    }

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      const msg = "Xác nhận mật khẩu mới không khớp.";
      toast.error(msg);
      setPasswordMessage({ type: "error", text: msg });
      return;
    }

    try {
      setIsLoading(true);
      await changePasswordApi({
        oldPassword: passwordData.oldPassword,
        newPassword: passwordData.newPassword,
      });

      setPasswordMessage({
        type: "success",
        text: "Đổi mật khẩu thành công! Hệ thống sẽ chuyển về trang đăng nhập sau 2 giây.",
      });

      setPasswordData({
        oldPassword: "",
        newPassword: "",
        confirmPassword: "",
      });

      setTimeout(() => {
        logout();
      }, 2000);
    } catch (err) {
      const errMsg =
        err?.message ||
        "Đổi mật khẩu thất bại. Vui lòng kiểm tra lại mật khẩu cũ.";
      setPasswordMessage({
        type: "error",
        text: Array.isArray(errMsg) ? errMsg.join(", ") : errMsg,
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-white dark:bg-[#0c111d] p-6 lg:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[#0f172a] dark:text-[#f8fafc]">
            Hồ sơ tài khoản & Tùy chọn cá nhân
          </h1>
          <p className="text-sm text-[#64748b] dark:text-[#94a3b8] mt-1">
            Quản lý thông tin định danh, ảnh đại diện, tùy chọn giao diện và bảo mật tài khoản
          </p>
        </div>

        <div className="flex border-b border-[#e2e8f0] dark:border-[#1e293b] gap-6 overflow-x-auto">
          {[
            { id: "info", label: "Thông tin cá nhân" },
            { id: "preferences", label: "Tùy chọn cá nhân" },
            { id: "security", label: "Bảo mật & Đổi mật khẩu" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`pb-3 text-sm font-semibold transition-colors border-b-2 whitespace-nowrap cursor-pointer ${
                activeTab === tab.id
                  ? "border-[#3f76ff] text-[#3f76ff]"
                  : "border-transparent text-[#64748b] hover:text-[#0f172a] dark:text-[#94a3b8]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === "info" && (
          <form
            onSubmit={handleUpdateProfile}
            className="rounded-xl border border-[#e2e8f0] dark:border-[#1e293b] p-6 bg-white dark:bg-[#131b2e] shadow-xs space-y-6"
          >
            {profileMessage.text && (
              <div
                className={`p-3.5 rounded-lg text-sm ${
                  profileMessage.type === "success"
                    ? "bg-green-50 text-green-700 dark:bg-green-950/40 dark:text-green-300 border border-green-200 dark:border-green-800"
                    : "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300 border border-red-200 dark:border-red-800"
                }`}
              >
                {profileMessage.text}
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#e2e8f0] dark:border-[#1e293b]">
              <div className="flex items-center gap-4">
                <PlaneAvatar
                  name={formData.name || formData.email}
                  avatar={formData.avatar}
                  size="h-16 w-16"
                  textSize="text-xl"
                />
                <div>
                  <h3 className="text-base font-bold text-[#0f172a] dark:text-[#f8fafc]">
                    {formData.name || "Chưa đặt tên"}
                  </h3>
                  <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-0.5">
                    {formData.email}
                  </p>
                  <div className="mt-1.5 inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">
                    Vai trò: {formData.role}
                  </div>
                </div>
              </div>

              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleAvatarSelected}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={isUploadingAvatar}
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-[#f8fafc] dark:bg-[#0c111d] hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b] text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] cursor-pointer disabled:opacity-50"
                >
                  {isUploadingAvatar ? "Đang tải ảnh..." : "Tải lên ảnh đại diện"}
                </button>
                <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8] mt-1">
                  JPG, PNG, WEBP, GIF tối đa 5MB
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] mb-1.5">
                  Họ và tên
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, name: e.target.value }))
                  }
                  placeholder="Nhập họ và tên"
                  className="w-full px-3 py-2 rounded-lg text-sm border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#0c111d] text-[#0f172a] dark:text-[#f8fafc] focus:outline-hidden focus:ring-2 focus:ring-[#3f76ff]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] mb-1.5">
                  Địa chỉ Email
                </label>
                <input
                  type="email"
                  value={formData.email}
                  disabled
                  className="w-full px-3 py-2 rounded-lg text-sm border border-[#e2e8f0] dark:border-[#1e293b] bg-gray-100 dark:bg-[#1a2337] text-gray-500 cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] mb-1.5">
                  Số điện thoại
                </label>
                <input
                  type="text"
                  value={formData.phoneNumber}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      phoneNumber: e.target.value,
                    }))
                  }
                  placeholder="+84912345678"
                  className="w-full px-3 py-2 rounded-lg text-sm border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#0c111d] text-[#0f172a] dark:text-[#f8fafc] focus:outline-hidden focus:ring-2 focus:ring-[#3f76ff]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] mb-1.5">
                  Quyền hạn trong hệ thống
                </label>
                <input
                  type="text"
                  value={formData.role.toUpperCase()}
                  disabled
                  className="w-full px-3 py-2 rounded-lg text-sm border border-[#e2e8f0] dark:border-[#1e293b] bg-gray-100 dark:bg-[#1a2337] text-gray-500 cursor-not-allowed font-medium"
                />
              </div>
            </div>

            <div className="flex justify-end pt-4 border-t border-[#e2e8f0] dark:border-[#1e293b]">
              <button
                type="submit"
                disabled={isLoading}
                className="px-5 py-2 rounded-lg text-sm font-semibold bg-[#3f76ff] hover:bg-[#3465dd] text-white shadow-xs transition-colors cursor-pointer disabled:opacity-50"
              >
                {isLoading ? "Đang lưu..." : "Lưu thay đổi"}
              </button>
            </div>
          </form>
        )}

        {activeTab === "preferences" && (
          <form
            onSubmit={handleSavePreferences}
            className="rounded-xl border border-[#e2e8f0] dark:border-[#1e293b] p-6 bg-white dark:bg-[#131b2e] shadow-xs space-y-6"
          >
            {prefMessage.text && (
              <div
                className={`p-3.5 rounded-lg text-sm ${
                  prefMessage.type === "success"
                    ? "bg-green-50 text-green-700 dark:bg-green-950/40 dark:text-green-300 border border-green-200 dark:border-green-800"
                    : "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300 border border-red-200 dark:border-red-800"
                }`}
              >
                {prefMessage.text}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] mb-1.5">
                  Chủ đề giao diện (Theme)
                </label>
                <PlaneDropdown
                  value={preferences.theme}
                  onChange={(val) =>
                    setPreferences((prev) => ({ ...prev, theme: val }))
                  }
                  variant="select"
                  showSearch={false}
                  dropdownWidth="w-full"
                  options={[
                    { value: "light", label: "Sáng (Light)" },
                    { value: "dark", label: "Tối (Dark)" },
                    { value: "system", label: "Theo hệ thống" },
                  ]}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] mb-1.5">
                  Ngôn ngữ hiển thị
                </label>
                <PlaneDropdown
                  value={preferences.language}
                  onChange={(val) =>
                    setPreferences((prev) => ({ ...prev, language: val }))
                  }
                  variant="select"
                  showSearch={false}
                  dropdownWidth="w-full"
                  options={[
                    { value: "vi", label: "Tiếng Việt", badge: "VI" },
                    { value: "en", label: "English", badge: "EN" },
                  ]}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] mb-1.5">
                  Chế độ xem mặc định
                </label>
                <PlaneDropdown
                  value={preferences.defaultView}
                  onChange={(val) =>
                    setPreferences((prev) => ({
                      ...prev,
                      defaultView: val,
                    }))
                  }
                  variant="select"
                  showSearch={false}
                  dropdownWidth="w-full"
                  options={[
                    { value: "kanban", label: "Bảng Kanban", badge: "BOARD" },
                    { value: "list", label: "Danh sách (List)", badge: "LIST" },
                    { value: "calendar", label: "Lịch (Calendar)", badge: "CAL" },
                  ]}
                />
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-[#e2e8f0] dark:border-[#1e293b]">
              <label className="flex items-center justify-between gap-4 py-1 cursor-pointer">
                <div>
                  <div className="text-sm font-semibold text-[#0f172a] dark:text-[#f8fafc]">
                    Thông báo qua Email
                  </div>
                  <div className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                    Nhận email khi có lời mời dự án, bình luận hoặc cập nhật công việc
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={preferences.emailNotifications}
                  onChange={(e) =>
                    setPreferences((prev) => ({
                      ...prev,
                      emailNotifications: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded border-[#cbd5e1] text-[#3f76ff]"
                />
              </label>

              <label className="flex items-center justify-between gap-4 py-1 cursor-pointer">
                <div>
                  <div className="text-sm font-semibold text-[#0f172a] dark:text-[#f8fafc]">
                    Thông báo trong ứng dụng
                  </div>
                  <div className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                    Hiển thị thông báo trực tiếp tại hộp thư thông báo (Inbox)
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={preferences.inAppNotifications}
                  onChange={(e) =>
                    setPreferences((prev) => ({
                      ...prev,
                      inAppNotifications: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded border-[#cbd5e1] text-[#3f76ff]"
                />
              </label>
            </div>

            <div className="flex justify-end pt-4 border-t border-[#e2e8f0] dark:border-[#1e293b]">
              <button
                type="submit"
                disabled={isSavingPrefs}
                className="px-5 py-2 rounded-lg text-sm font-semibold bg-[#3f76ff] hover:bg-[#3465dd] text-white shadow-xs transition-colors cursor-pointer disabled:opacity-50"
              >
                {isSavingPrefs ? "Đang lưu..." : "Lưu tùy chọn"}
              </button>
            </div>
          </form>
        )}

        {activeTab === "security" && (
          <form
            onSubmit={handleChangePassword}
            className="rounded-xl border border-[#e2e8f0] dark:border-[#1e293b] p-6 bg-white dark:bg-[#131b2e] shadow-xs space-y-6"
          >
            {passwordMessage.text && (
              <div
                className={`p-3.5 rounded-lg text-sm ${
                  passwordMessage.type === "success"
                    ? "bg-green-50 text-green-700 dark:bg-green-950/40 dark:text-green-300 border border-green-200 dark:border-green-800"
                    : "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300 border border-red-200 dark:border-red-800"
                }`}
              >
                {passwordMessage.text}
              </div>
            )}

            <div className="space-y-4 max-w-lg">
              <div>
                <label className="block text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] mb-1.5">
                  Mật khẩu hiện tại
                </label>
                <input
                  type="password"
                  value={passwordData.oldPassword}
                  onChange={(e) =>
                    setPasswordData((prev) => ({
                      ...prev,
                      oldPassword: e.target.value,
                    }))
                  }
                  placeholder="Nhập mật khẩu hiện tại"
                  className="w-full px-3 py-2 rounded-lg text-sm border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#0c111d] text-[#0f172a] dark:text-[#f8fafc] focus:outline-hidden focus:ring-2 focus:ring-[#3f76ff]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] mb-1.5">
                  Mật khẩu mới (tối thiểu 6 ký tự)
                </label>
                <input
                  type="password"
                  value={passwordData.newPassword}
                  onChange={(e) =>
                    setPasswordData((prev) => ({
                      ...prev,
                      newPassword: e.target.value,
                    }))
                  }
                  placeholder="Nhập mật khẩu mới"
                  className="w-full px-3 py-2 rounded-lg text-sm border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#0c111d] text-[#0f172a] dark:text-[#f8fafc] focus:outline-hidden focus:ring-2 focus:ring-[#3f76ff]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0f172a] dark:text-[#f8fafc] mb-1.5">
                  Xác nhận lại mật khẩu mới
                </label>
                <input
                  type="password"
                  value={passwordData.confirmPassword}
                  onChange={(e) =>
                    setPasswordData((prev) => ({
                      ...prev,
                      confirmPassword: e.target.value,
                    }))
                  }
                  placeholder="Nhập lại mật khẩu mới"
                  className="w-full px-3 py-2 rounded-lg text-sm border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#0c111d] text-[#0f172a] dark:text-[#f8fafc] focus:outline-hidden focus:ring-2 focus:ring-[#3f76ff]"
                />
              </div>
            </div>

            <div className="flex justify-end pt-4 border-t border-[#e2e8f0] dark:border-[#1e293b]">
              <button
                type="submit"
                disabled={isLoading}
                className="px-5 py-2 rounded-lg text-sm font-semibold bg-[#3f76ff] hover:bg-[#3465dd] text-white shadow-xs transition-colors cursor-pointer disabled:opacity-50"
              >
                {isLoading ? "Đang xử lý..." : "Cập nhật mật khẩu"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
