import { useState, useEffect, useMemo } from "react";
import { useLocation } from "react-router";
import {
  ArrowLeftIcon,
  EnvelopeIcon,
  KeyIcon,
  LockClosedIcon,
  UserIcon,
} from "@heroicons/react/24/outline";
import { yupResolver } from "@hookform/resolvers/yup";
import { useForm } from "react-hook-form";

import Logo from "assets/appLogo.svg?react";
import { Button } from "components/ui/Button";
import { Card } from "components/ui/Card";
import { Input, InputErrorMsg } from "components/ui/Form";
import { useAuthContext } from "app/contexts/auth/context";
import { REDIRECT_URL_KEY } from "constants/app.constant";
import { previewProjectInvitationApi } from "api/workspace.api";
import { forgotPasswordApi, resetPasswordApi } from "api/auth";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "./schema";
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
  const [authMode, setAuthMode] = useState("login");
  const [resetEmail, setResetEmail] = useState("");
  const [recoverySubmitting, setRecoverySubmitting] = useState(false);
  const [recoveryError, setRecoveryError] = useState("");
  const [invitePreview, setInvitePreview] = useState(null);
  const [inviteError, setInviteError] = useState("");
  const { login, signup, errorMessage, isLoading } = useAuthContext();

  const isSignUp = authMode === "signup";
  const isForgot = authMode === "forgot";
  const isReset = authMode === "reset";
  const isRecovery = isForgot || isReset;

  const inviteToken = useMemo(
    () => extractInviteTokenFromSearch(location.search),
    [location.search],
  );

  const activeSchema = useMemo(() => {
    if (isSignUp) return registerSchema;
    if (isForgot) return forgotPasswordSchema;
    if (isReset) return resetPasswordSchema;
    return loginSchema;
  }, [isForgot, isReset, isSignUp]);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    getValues,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(activeSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
      code: "",
      newPassword: "",
      confirmNewPassword: "",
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

  const switchMode = (nextMode, prefillEmail) => {
    setAuthMode(nextMode);
    setRecoveryError("");
    reset({
      name: "",
      email: prefillEmail ?? (invitePreview?.invitedEmail || ""),
      password: "",
      confirmPassword: "",
      code: "",
      newPassword: "",
      confirmNewPassword: "",
    });
  };

  const handleResendOtp = async () => {
    if (!resetEmail || recoverySubmitting) return;
    setRecoverySubmitting(true);
    setRecoveryError("");
    try {
      await forgotPasswordApi({ email: resetEmail });
    } catch (err) {
      setRecoveryError(
        err?.message ||
          err?.response?.data?.message ||
          "Không thể gửi lại mã OTP. Vui lòng thử lại.",
      );
    } finally {
      setRecoverySubmitting(false);
    }
  };

  const onSubmit = async (data) => {
    if (isSignUp) {
      signup({
        email: data.email,
        password: data.password,
        name: data.name,
      });
      return;
    }
    if (authMode === "login") {
      login({
        email: data.email,
        password: data.password,
      });
      return;
    }
    if (isForgot) {
      setRecoverySubmitting(true);
      setRecoveryError("");
      try {
        const normalizedEmail = data.email.trim();
        await forgotPasswordApi({ email: normalizedEmail });
        setResetEmail(normalizedEmail);
        switchMode("reset", normalizedEmail);
      } catch (err) {
        setRecoveryError(
          err?.message ||
            err?.response?.data?.message ||
            "Không thể gửi mã OTP. Vui lòng thử lại.",
        );
      } finally {
        setRecoverySubmitting(false);
      }
      return;
    }
    if (isReset) {
      setRecoverySubmitting(true);
      setRecoveryError("");
      try {
        await resetPasswordApi({
          code: data.code.trim(),
          newPassword: data.newPassword,
        });
        switchMode("login", resetEmail);
      } catch (err) {
        setRecoveryError(
          err?.message ||
            err?.response?.data?.message ||
            "Mã OTP không hợp lệ hoặc đã hết hạn.",
        );
      } finally {
        setRecoverySubmitting(false);
      }
    }
  };

  const pageTitle = isSignUp
    ? "Đăng ký"
    : isForgot
    ? "Quên mật khẩu"
    : isReset
    ? "Đặt lại mật khẩu"
    : "Đăng nhập";

  const headingTitle = isSignUp
    ? "Tạo tài khoản mới"
    : isForgot
    ? "Quên mật khẩu"
    : isReset
    ? "Đặt lại mật khẩu"
    : "PTIT Groupwork";

  const headingSubtitle = isSignUp
    ? "Điền thông tin để tham gia không gian làm việc"
    : isForgot
    ? "Nhập email đã đăng ký để nhận mã xác thực OTP"
    : isReset
    ? `Nhập mã OTP 6 số đã gửi tới ${resetEmail || "email của bạn"}`
    : "Hệ thống quản lý công việc và nhóm học tập";

  const submitting = isRecovery ? recoverySubmitting : isLoading;

  return (
    <Page title={pageTitle}>
      <main className="min-h-100vh grid w-full grow grid-cols-1 place-items-center bg-gray-50 dark:bg-dark-900">
        <div className="w-full max-w-[28rem] p-4 sm:px-5">
          <div className="text-center">
            <Logo className="mx-auto size-16" />
            <div className="mt-4">
              <h2 className="text-2xl font-semibold text-gray-700 dark:text-dark-100">
                {headingTitle}
              </h2>
              <p className="text-sm text-gray-400 dark:text-dark-300 mt-1">
                {headingSubtitle}
              </p>
            </div>
          </div>

          <Card className="mt-5 rounded-xl p-5 lg:p-7 shadow-sm border border-gray-150 dark:border-dark-600 bg-white dark:bg-dark-800">
            {!isRecovery && invitePreview && invitePreview.status === "PENDING" && (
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
            {!isRecovery && invitePreview && invitePreview.status !== "PENDING" && (
              <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200">
                {INVITE_STATUS_MESSAGES[invitePreview.status] || "Lời mời này hiện không còn khả dụng."}
              </div>
            )}
            {!isRecovery && !invitePreview && inviteError && (
              <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200">
                {inviteError}
              </div>
            )}

            {!isRecovery ? (
              <div className="flex border-b border-gray-200 dark:border-dark-600 mb-5">
                <button
                  type="button"
                  onClick={() => isSignUp && switchMode("login")}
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
                  onClick={() => !isSignUp && switchMode("signup")}
                  className={`flex-1 pb-3 text-sm font-semibold transition-colors border-b-2 ${
                    isSignUp
                      ? "border-primary-600 text-primary-600 dark:text-primary-400 dark:border-primary-400"
                      : "border-transparent text-gray-500 hover:text-gray-700 dark:text-dark-300"
                  }`}
                >
                  Đăng ký
                </button>
              </div>
            ) : (
              <div className="mb-5 flex items-center justify-between border-b border-gray-200 pb-3 dark:border-dark-600">
                <button
                  type="button"
                  onClick={() => switchMode("login", resetEmail || getValues("email"))}
                  className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-gray-500 transition-colors hover:text-gray-800 dark:text-dark-300 dark:hover:text-dark-100"
                >
                  <ArrowLeftIcon className="size-4" />
                  Quay lại đăng nhập
                </button>
                <span className="text-xs font-medium text-gray-400 dark:text-dark-300">
                  {isForgot ? "Bước 1/2" : "Bước 2/2"}
                </span>
              </div>
            )}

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

                {!isReset && (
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
                )}

                {!isRecovery && (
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
                )}

                {authMode === "login" && (
                  <div className="flex justify-end -mt-1">
                    <button
                      type="button"
                      onClick={() => switchMode("forgot", getValues("email"))}
                      className="cursor-pointer text-xs font-medium text-primary-600 hover:underline dark:text-primary-400"
                    >
                      Quên mật khẩu?
                    </button>
                  </div>
                )}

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

                {isReset && (
                  <>
                    <Input
                      label={
                        <span>
                          Mã OTP (6 chữ số) <span className="text-red-500 font-bold">*</span>
                        </span>
                      }
                      placeholder="Nhập mã OTP từ email"
                      inputMode="numeric"
                      maxLength={6}
                      prefix={
                        <KeyIcon
                          className="size-5 transition-colors duration-200"
                          strokeWidth="1"
                        />
                      }
                      {...register("code")}
                      error={errors?.code?.message}
                    />
                    <Input
                      label={
                        <span>
                          Mật khẩu mới <span className="text-red-500 font-bold">*</span>
                        </span>
                      }
                      placeholder="Tối thiểu 6 ký tự"
                      type="password"
                      prefix={
                        <LockClosedIcon
                          className="size-5 transition-colors duration-200"
                          strokeWidth="1"
                        />
                      }
                      {...register("newPassword")}
                      error={errors?.newPassword?.message}
                    />
                    <Input
                      label={
                        <span>
                          Xác nhận mật khẩu mới <span className="text-red-500 font-bold">*</span>
                        </span>
                      }
                      placeholder="Nhập lại mật khẩu mới"
                      type="password"
                      prefix={
                        <LockClosedIcon
                          className="size-5 transition-colors duration-200"
                          strokeWidth="1"
                        />
                      }
                      {...register("confirmNewPassword")}
                      error={errors?.confirmNewPassword?.message}
                    />
                  </>
                )}
              </div>

              <div className="mt-3">
                <InputErrorMsg
                  when={Boolean(
                    isRecovery
                      ? recoveryError
                      : errorMessage && errorMessage?.message,
                  )}
                >
                  {isRecovery ? recoveryError : errorMessage?.message}
                </InputErrorMsg>
              </div>

              <Button
                type="submit"
                className="mt-5 w-full font-medium"
                color="primary"
                disabled={submitting}
              >
                {submitting
                  ? "Đang xử lý..."
                  : isSignUp
                  ? "Đăng ký tài khoản"
                  : isForgot
                  ? "Gửi mã xác thực OTP"
                  : isReset
                  ? "Đặt lại mật khẩu"
                  : "Đăng nhập"}
              </Button>

              {isReset && (
                <div className="mt-3 text-center">
                  <button
                    type="button"
                    disabled={recoverySubmitting}
                    onClick={handleResendOtp}
                    className="cursor-pointer text-xs font-medium text-primary-600 hover:underline disabled:opacity-50 dark:text-primary-400"
                  >
                    Chưa nhận được mã? Gửi lại OTP
                  </button>
                </div>
              )}
            </form>
          </Card>
        </div>
      </main>
    </Page>
  );
}
