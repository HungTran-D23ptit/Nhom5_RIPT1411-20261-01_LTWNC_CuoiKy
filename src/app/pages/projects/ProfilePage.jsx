import { useState, useEffect } from "react";
import { toast } from "sonner";
import { useAuthContext } from "app/contexts/auth/context";
import { getProfileApi, changePasswordApi } from "api/auth";
import axios from "utils/axios";

export default function ProfilePage() {
  const { user: authUser, logout } = useAuthContext();

  const [activeTab, setActiveTab] = useState("info");
  const [isLoading, setIsLoading] = useState(false);
  const [profileMessage, setProfileMessage] = useState({ type: "", text: "" });
  const [passwordMessage, setPasswordMessage] = useState({ type: "", text: "" });

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phoneNumber: "",
    role: "",
  });

  const [passwordData, setPasswordData] = useState({
    oldPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        setIsLoading(true);
        const res = await getProfileApi();
        const data = res.data?.data || res.data;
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
          });
        }
      } catch {
        if (authUser) {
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
          });
        }
      } finally {
        setIsLoading(false);
      }
    };

    fetchProfile();
  }, [authUser]);

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setProfileMessage({ type: "", text: "" });

    try {
      setIsLoading(true);
      const res = await axios.put("/api/user/profile", {
        name: formData.name,
        phoneNumber: formData.phoneNumber,
      });

      const updated = res.data?.data || res.data;
      setProfileMessage({
        type: "success",
        text: "Cập nhật thông tin cá nhân thành công!",
      });

      if (updated?.name) {
        setFormData((prev) => ({ ...prev, name: updated.name }));
      }
    } catch (err) {
      const errMsg =
        err?.response?.data?.message ||
        err?.message ||
        "Cập nhật thông tin thất bại.";
      setProfileMessage({
        type: "error",
        text: Array.isArray(errMsg) ? errMsg.join(", ") : errMsg,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPasswordMessage({ type: "", text: "" });

    if (!passwordData.oldPassword || !passwordData.newPassword) {
      const msg = "Vui lòng nhập đầy đủ mật khẩu cũ và mới.";
      toast.error(msg);
      setPasswordMessage({
        type: "error",
        text: msg,
      });
      return;
    }

    if (passwordData.newPassword.length < 6) {
      const msg = "Mật khẩu mới phải có tối thiểu 6 ký tự.";
      toast.error(msg);
      setPasswordMessage({
        type: "error",
        text: msg,
      });
      return;
    }

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      const msg = "Xác nhận mật khẩu mới không khớp.";
      toast.error(msg);
      setPasswordMessage({
        type: "error",
        text: msg,
      });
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
        err?.response?.data?.message ||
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
            Hồ sơ tài khoản
          </h1>
          <p className="text-sm text-[#64748b] dark:text-[#94a3b8] mt-1">
            Quản lý thông tin định danh cá nhân và bảo mật tài khoản
          </p>
        </div>

        <div className="flex border-b border-[#e2e8f0] dark:border-[#1e293b] gap-6">
          <button
            type="button"
            onClick={() => setActiveTab("info")}
            className={`pb-3 text-sm font-semibold transition-colors border-b-2 ${
              activeTab === "info"
                ? "border-[#3f76ff] text-[#3f76ff]"
                : "border-transparent text-[#64748b] hover:text-[#0f172a] dark:text-[#94a3b8]"
            }`}
          >
            Thông tin cá nhân
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("security")}
            className={`pb-3 text-sm font-semibold transition-colors border-b-2 ${
              activeTab === "security"
                ? "border-[#3f76ff] text-[#3f76ff]"
                : "border-transparent text-[#64748b] hover:text-[#0f172a] dark:text-[#94a3b8]"
            }`}
          >
            Bảo mật & Đổi mật khẩu
          </button>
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

            <div className="flex items-center gap-4 pb-6 border-b border-[#e2e8f0] dark:border-[#1e293b]">
              <div className="h-16 w-16 rounded-full bg-[#3f76ff] text-white flex items-center justify-center font-bold text-xl uppercase shadow-xs">
                {(formData.name || formData.email || "U")[0]}
              </div>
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
                  placeholder="0912345678"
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

