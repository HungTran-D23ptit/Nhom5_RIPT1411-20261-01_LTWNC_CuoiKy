import { jwtDecode } from "jwt-decode";
import axios from "./axios";

const isTokenValid = (authToken) => {
  if (typeof authToken !== "string" || !authToken.trim()) {
    return false;
  }

  try {
    const decoded = jwtDecode(authToken);
    const currentTime = Date.now() / 1000;
    return decoded.exp > currentTime;
  } catch {
    return false;
  }
};

const setSession = (authToken, refreshToken) => {
  if (typeof authToken === "string" && authToken.trim() !== "") {
    localStorage.setItem("authToken", authToken);
    localStorage.setItem("token", authToken);
    if (refreshToken) {
      localStorage.setItem("refreshToken", refreshToken);
    }
    axios.defaults.headers.common.Authorization = `Bearer ${authToken}`;
  } else {
    localStorage.removeItem("authToken");
    localStorage.removeItem("token");
    localStorage.removeItem("refreshToken");
    delete axios.defaults.headers.common.Authorization;
  }
};

export { isTokenValid, setSession };
