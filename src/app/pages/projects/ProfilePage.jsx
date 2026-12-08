import { useState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { ComputerDesktopIcon, MoonIcon, SunIcon } from "@heroicons/react/24/outline";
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

const THEME_OPTIONS = [
  { value: "light", label: "Sáng", desc: "Nền sáng rõ nét cho môi trường đủ ánh sáng", Icon: SunIcon },
  { value: "dark", label: "Tối", desc: "Giảm chói mắt khi làm việc ban đêm", Icon: MoonIcon },
  { value: "system", label: "Theo hệ thống", desc: "Tự động đồng bộ theo giao diện thiết bị", Icon: ComputerDesktopIcon },
];

export default function ProfilePage() {
  const { user: authUser, logout } = useAuthContext();
  const { themeMode, setThemeMode } = useThemeContext();
  const fileInputRef = useRef(null);

  const [activeTab, setActiveTab] = useState("info");
  const [isLoading, setIsLoading] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isSavingPrefs, setIsSavingPrefs] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phoneNumber: "",
    role: "",
    avatar: "",
  });

  const [theme, setTheme] = useState(themeMode || "light");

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
          if (prefData?.theme) {
            setTheme(prefData.theme);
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
    } catch {
      return;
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
    } catch {
      return;
    } finally {
      setIsUploadingAvatar(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleSaveTheme = async (e) => {
    e.preventDefault();
    try {
      setIsSavingPrefs(true);
      await updateMyPreferencesApi({ theme });
      if (theme === "light" || theme === "dark" || theme === "system") {
        setThemeMode(theme);
      }
    } catch {
      return;
    } finally {
      setIsSavingPrefs(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();

    if (!passwordData.oldPassword || !passwordData.newPassword) {
      toast.error("Vui lòng nhập đầy đủ mật khẩu hiện tại và mật khẩu mới.");
      return;
    }

    if (passwordData.newPassword.length < 6) {
      toast.error("Mật khẩu mới phải có tối thiểu 6 ký tự.");
      return;
    }

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      toast.error("Xác nhận mật khẩu mới không khớp.");
      return;
    }

    try {
      setIsLoading(true);
      await changePasswordApi({
        oldPassword: passwordData.oldPassword,
        newPassword: passwordData.newPassword,
      });

      setPasswordData({
        oldPassword: "",
        newPassword: "",
        confirmPassword: "",
      });

      setTimeout(() => {
        logout();
      }, 2000);
    } catch {
      return;
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-white dark:bg-[#0c111d] p-6 lg:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[#0f172a] dark:text-[#f8fafc]">
            Hồ sơ tài khoản
          </h1>
          <p className="text-sm text-[#64748b] dark:text-[#94a3b8] mt-1">
            Quản lý thông tin định danh, ảnh đại diện, chủ đề giao diện và bảo mật tài khoản
          </p>
        </div>

        <div className="flex border-b border-[#e2e8f0] dark:border-[#1e293b] gap-6 overflow-x-auto">
          {[
            { id: "info", label: "Thông tin cá nhân" },
            { id: "appearance", label: "Giao diện" },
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

        {activeTab === "appearance" && (
          <form
            onSubmit={handleSaveTheme}
            className="rounded-xl border border-[#e2e8f0] dark:border-[#1e293b] p-6 bg-white dark:bg-[#131b2e] shadow-xs space-y-6"
          >
            <div>
              <h3 className="text-sm font-bold text-[#0f172a] dark:text-[#f8fafc]">
                Chủ đề giao diện
              </h3>
              <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-1">
                Chọn chế độ hiển thị ưa thích, cấu hình được đồng bộ theo tài khoản của bạn.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {THEME_OPTIONS.map(({ value, label, desc, Icon }) => {
                const selected = theme === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setTheme(value)}
                    className={`flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                      selected
                        ? "border-[#3f76ff] bg-[#3f76ff]/5 ring-1 ring-[#3f76ff]/20"
                        : "border-[#e2e8f0] dark:border-[#1e293b] hover:bg-slate-50 dark:hover:bg-slate-900/40"
                    }`}
                  >
                    <span
                      className={`flex size-9 items-center justify-center rounded-lg ${
                        selected
                          ? "bg-[#3f76ff] text-white"
                          : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                      }`}
                    >
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <div>
                      <div className="text-sm font-semibold text-[#0f172a] dark:text-[#f8fafc]">
                        {label}
                      </div>
                      <p className="mt-0.5 text-xs text-[#64748b] dark:text-[#94a3b8]">
                        {desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex justify-end pt-4 border-t border-[#e2e8f0] dark:border-[#1e293b]">
              <button
                type="submit"
                disabled={isSavingPrefs}
                className="px-5 py-2 rounded-lg text-sm font-semibold bg-[#3f76ff] hover:bg-[#3465dd] text-white shadow-xs transition-colors cursor-pointer disabled:opacity-50"
              >
                {isSavingPrefs ? "Đang lưu..." : "Lưu giao diện"}
              </button>
            </div>
          </form>
        )}

        {activeTab === "security" && (
          <form
            onSubmit={handleChangePassword}
            className="rounded-xl border border-[#e2e8f0] dark:border-[#1e293b] p-6 bg-white dark:bg-[#131b2e] shadow-xs space-y-6"
          >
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
