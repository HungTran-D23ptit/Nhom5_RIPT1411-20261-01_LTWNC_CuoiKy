import { useState, useEffect, useMemo } from "react";
import { useLocation } from "react-router";
import { EnvelopeIcon, LockClosedIcon, UserIcon } from "@heroicons/react/24/outline";
import { yupResolver } from "@hookform/resolvers/yup";
import { useForm } from "react-hook-form";

import Logo from "assets/appLogo.svg?react";
import { Button, Card, Input, InputErrorMsg } from "components/ui";
import { useAuthContext } from "app/contexts/auth/context";
import { REDIRECT_URL_KEY } from "constants/app.constant";
import { previewProjectInvitationApi } from "api/workspace.api";
import { loginSchema, registerSchema } from "./schema";
import { Page } from "components/shared/Page";

const INVITE_STATUS_MESSAGES = {
  EXPIRED: "Liên kết lời mời này đã hết hạn. Vui lòng liên hệ chủ dự án để gửi lại lời mời mới.",
  REVOKED: "Lời mời này đã bị chủ dự án thu hồi.",
  ACCEPTED: "Lời mời này đã được chấp nhận trước đó. Bạn có thể đăng nhập để truy cập dự án.",
  DECLINED: "Lời mời này đã bị từ chối trước đó.",
};

function extractInviteTokenFromSearch(search) {
  const redirect = new URLSearchParams(search).get(REDIRECT_URL_KEY);
  if (!redirect) return "";
  const queryStart = redirect.indexOf("?");
  if (queryStart === -1) return "";
  return new URLSearchParams(redirect.slice(queryStart + 1)).get("inviteToken")?.trim() || "";
}

export default function SignIn() {
  const location = useLocation();
  const [isSignUp, setIsSignUp] = useState(false);
  const [invitePreview, setInvitePreview] = useState(null);
  const [inviteError, setInviteError] = useState("");
  const { login, signup, errorMessage, isLoading } = useAuthContext();

  const inviteToken = useMemo(
    () => extractInviteTokenFromSearch(location.search),
    [location.search],
  );

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(isSignUp ? registerSchema : loginSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  useEffect(() => {
    if (!inviteToken) {
      setInvitePreview(null);
      setInviteError("");
      return;
    }
    let active = true;
    previewProjectInvitationApi(inviteToken)
      .then((res) => {
        if (!active) return;
        const data = res?.data?.data || res?.data || null;
        setInvitePreview(data);
        setInviteError("");
        if (data?.invitedEmail) {
          setValue("email", data.invitedEmail);
        }
      })
      .catch((err) => {
        if (!active) return;
        setInvitePreview(null);
        setInviteError(
          err?.message ||
            err?.response?.data?.message ||
            "Liên kết lời mời không hợp lệ hoặc đã hết hạn.",
        );
      });
    return () => {
      active = false;
    };
  }, [inviteToken, setValue]);

  const handleToggleMode = () => {
    setIsSignUp((prev) => !prev);
    reset({
      name: "",
      email: invitePreview?.invitedEmail || "",
      password: "",
      confirmPassword: "",
    });
  };

  const onSubmit = (data) => {
    if (isSignUp) {
      signup({
        email: data.email,
        password: data.password,
        name: data.name,
      });
    } else {
      login({
        email: data.email,
        password: data.password,
      });
    }
  };

  return (
    <Page title={isSignUp ? "Đăng ký" : "Đăng nhập"}>
      <main className="min-h-100vh grid w-full grow grid-cols-1 place-items-center bg-gray-50 dark:bg-dark-900">
        <div className="w-full max-w-[28rem] p-4 sm:px-5">
          <div className="text-center">
            <Logo className="mx-auto size-16" />
            <div className="mt-4">
              <h2 className="text-2xl font-semibold text-gray-700 dark:text-dark-100">
                {isSignUp ? "Tạo tài khoản mới" : "PTIT Groupwork"}
              </h2>
              <p className="text-sm text-gray-400 dark:text-dark-300 mt-1">
                {isSignUp
                  ? "Điền thông tin để tham gia không gian làm việc"
                  : "Hệ thống quản lý công việc và nhóm học tập"}
              </p>
            </div>
          </div>

          <Card className="mt-5 rounded-xl p-5 lg:p-7 shadow-sm border border-gray-150 dark:border-dark-600 bg-white dark:bg-dark-800">
            {invitePreview && invitePreview.status === "PENDING" && (
              <div className="mb-4 rounded-xl border border-blue-200 bg-blue-50/80 px-3.5 py-3 text-xs text-blue-900 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-100">
                <p className="font-semibold">
                  Lời mời tham gia dự án &ldquo;{invitePreview.projectName}&rdquo;
                </p>
                <p className="mt-1 leading-relaxed text-blue-800/90 dark:text-blue-200/90">
                  Vai trò: <strong>{invitePreview.roleName}</strong> · Email được mời:{" "}
                  <strong>{invitePreview.invitedEmail}</strong>.
                  {" "}Đăng nhập hoặc chuyển sang tab <strong>Đăng ký</strong> bằng đúng email này để tự động tham gia dự án.
                </p>
              </div>
            )}
            {invitePreview && invitePreview.status !== "PENDING" && (
              <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200">
                {INVITE_STATUS_MESSAGES[invitePreview.status] || "Lời mời này hiện không còn khả dụng."}
              </div>
            )}
            {!invitePreview && inviteError && (
              <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200">
                {inviteError}
              </div>
            )}
            <div className="flex border-b border-gray-200 dark:border-dark-600 mb-5">
              <button
                type="button"
                onClick={() => isSignUp && handleToggleMode()}
                className={`flex-1 pb-3 text-sm font-semibold transition-colors border-b-2 ${
                  !isSignUp
                    ? "border-primary-600 text-primary-600 dark:text-primary-400 dark:border-primary-400"
                    : "border-transparent text-gray-500 hover:text-gray-700 dark:text-dark-300"
                }`}
              >
                Đăng nhập
              </button>
              <button
                type="button"
                onClick={() => !isSignUp && handleToggleMode()}
                className={`flex-1 pb-3 text-sm font-semibold transition-colors border-b-2 ${
                  isSignUp
                    ? "border-primary-600 text-primary-600 dark:text-primary-400 dark:border-primary-400"
                    : "border-transparent text-gray-500 hover:text-gray-700 dark:text-dark-300"
                }`}
              >
                Đăng ký
              </button>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} autoComplete="off">
              <div className="space-y-4">
                {isSignUp && (
                  <Input
                    label={
                      <span>
                        Họ và tên <span className="text-red-500 font-bold">*</span>
                      </span>
                    }
                    placeholder="Nguyễn Văn A"
                    prefix={
                      <UserIcon
                        className="size-5 transition-colors duration-200"
                        strokeWidth="1"
                      />
                    }
                    {...register("name")}
                    error={errors?.name?.message}
                  />
                )}

                <Input
                  label={
                    <span>
                      Email <span className="text-red-500 font-bold">*</span>
                    </span>
                  }
                  placeholder="name@ptit.edu.vn"
                  type="email"
                  prefix={
                    <EnvelopeIcon
                      className="size-5 transition-colors duration-200"
                      strokeWidth="1"
                    />
                  }
                  {...register("email")}
                  error={errors?.email?.message}
                />

                <Input
                  label={
                    <span>
                      Mật khẩu <span className="text-red-500 font-bold">*</span>
                    </span>
                  }
                  placeholder="Nhập mật khẩu"
                  type="password"
                  prefix={
                    <LockClosedIcon
                      className="size-5 transition-colors duration-200"
                      strokeWidth="1"
                    />
                  }
                  {...register("password")}
                  error={errors?.password?.message}
                />

                {isSignUp && (
                  <Input
                    label={
                      <span>
                        Xác nhận mật khẩu <span className="text-red-500 font-bold">*</span>
                      </span>
                    }
                    placeholder="Nhập lại mật khẩu"
                    type="password"
                    prefix={
                      <LockClosedIcon
                        className="size-5 transition-colors duration-200"
                        strokeWidth="1"
                      />
                    }
                    {...register("confirmPassword")}
                    error={errors?.confirmPassword?.message}
                  />
                )}
              </div>

              <div className="mt-3">
                <InputErrorMsg
                  when={Boolean(errorMessage && errorMessage?.message)}
                >
                  {errorMessage?.message}
                </InputErrorMsg>
              </div>

              <Button
                type="submit"
                className="mt-5 w-full font-medium"
                color="primary"
                disabled={isLoading}
              >
                {isLoading
                  ? "Đang xử lý..."
                  : isSignUp
                  ? "Đăng ký tài khoản"
                  : "Đăng nhập"}
              </Button>
            </form>
          </Card>
        </div>
      </main>
    </Page>
  );
}
