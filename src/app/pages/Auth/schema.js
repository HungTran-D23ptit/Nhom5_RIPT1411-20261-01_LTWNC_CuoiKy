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

export const schema = loginSchema;
