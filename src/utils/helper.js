import { toast } from "sonner";
import store from "../states/configureStore";

export const VALIDATE_EMAIL_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9_.+-]{1,}@[a-z0-9]{1,}(\.[a-z0-9]{1,}){1,2}$/;
export const VALIDATE_PASSWORD_REGEX = /^(?=.*?[A-Z])(?=.*?[a-z])(?=.*?[0-9])(?=.*?[^\w\s]).{6,50}$/;
export const VALIDATE_PHONE_REGEX_RULE = /^[0-9]{3}[0-9]{3}[0-9]{4}$/;

export const handleCheckRoute = (routes, currentRoute) => {
  if (routes && routes.length > 0) {
    return routes.includes(currentRoute);
  }
  return false;
};

export const hasPermission = (authUserOrPermissions, maybePermissions) => {
  let authUser = null;
  let permissions = null;
  if (Array.isArray(authUserOrPermissions)) {
    permissions = authUserOrPermissions;
    const { auth } = store.getState();
    authUser = auth?.authUser;
  } else {
    authUser = authUserOrPermissions;
    permissions = maybePermissions;
  }
  if (!permissions || permissions.length === 0) return true;
  if (!authUser) {
    const { auth } = store.getState();
    authUser = auth?.authUser;
  }
  if (!authUser) return false;
  const userPerms = authUser.permissions || [];
  if (userPerms.includes("super-admin") || authUser.role === "ADMIN") {
    return true;
  }
  return permissions.some((permission) => userPerms.includes(permission));
};

export const isValidEmail = (email) => {
  if (email && typeof email === "string") {
    return VALIDATE_EMAIL_REGEX.test(email.trim());
  }
  return false;
};

export const isValidPassword = (password) => {
  if (password && typeof password === "string") {
    return VALIDATE_PASSWORD_REGEX.test(password.trim());
  }
  return false;
};

export const isValidPhone = (phone) => {
  if (phone && typeof phone === "string") {
    const trimPhone = phone.trim();
    if (trimPhone) {
      return VALIDATE_PHONE_REGEX_RULE.test(trimPhone);
    }
  }
  return false;
};

export const formatDate = (date) => {
  if (!date) return "";
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return "";
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${mm}/${dd}/${yyyy}`;
};

export const getNotification = (type, content) => {
  if (type === "error") {
    toast.error(content);
  } else if (type === "warning") {
    toast.warning(content);
  } else {
    toast.success(content);
  }
};
