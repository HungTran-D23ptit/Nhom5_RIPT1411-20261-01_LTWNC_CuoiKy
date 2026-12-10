import * as Yup from "yup";

export const loginSchema = Yup.object().shape({
  email: Yup.string().trim().email("Email không hợp lệ").required("Vui lòng nhập email"),
  password: Yup.string().trim().required("Vui lòng nhập mật khẩu"),
});

export const registerSchema = Yup.object().shape({
  name: Yup.string().trim().required("Vui lòng nhập họ và tên"),
  email: Yup.string().trim().email("Email không hợp lệ").required("Vui lòng nhập email"),
  password: Yup.string().trim().min(6, "Mật khẩu tối thiểu 6 ký tự").required("Vui lòng nhập mật khẩu"),
  confirmPassword: Yup.string()
    .trim()
    .required("Vui lòng xác nhận mật khẩu")
    .oneOf([Yup.ref("password")], "Mật khẩu xác nhận không khớp"),
});

export const forgotPasswordSchema = Yup.object().shape({
  email: Yup.string().trim().email("Email không hợp lệ").required("Vui lòng nhập email"),
});

export const resetPasswordSchema = Yup.object().shape({
  code: Yup.string()
    .trim()
    .matches(/^\d{6}$/, "Mã OTP gồm đúng 6 chữ số")
    .required("Vui lòng nhập mã OTP"),
  newPassword: Yup.string()
    .trim()
    .min(6, "Mật khẩu mới tối thiểu 6 ký tự")
    .required("Vui lòng nhập mật khẩu mới"),
  confirmNewPassword: Yup.string()
    .trim()
    .required("Vui lòng xác nhận mật khẩu mới")
    .oneOf([Yup.ref("newPassword")], "Mật khẩu xác nhận không khớp"),
});

export const schema = loginSchema;
