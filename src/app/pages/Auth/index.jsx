import { useState } from "react";
import { EnvelopeIcon, LockClosedIcon, UserIcon } from "@heroicons/react/24/outline";
import { yupResolver } from "@hookform/resolvers/yup";
import { useForm } from "react-hook-form";

import Logo from "assets/appLogo.svg?react";
import { Button, Card, Input, InputErrorMsg } from "components/ui";
import { useAuthContext } from "app/contexts/auth/context";
import { loginSchema, registerSchema } from "./schema";
import { Page } from "components/shared/Page";

export default function SignIn() {
  const [isSignUp, setIsSignUp] = useState(false);
  const { login, signup, errorMessage, isLoading } = useAuthContext();

  const {
    register,
    handleSubmit,
    reset,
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

  const handleToggleMode = () => {
    setIsSignUp(!isSignUp);
    reset();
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
