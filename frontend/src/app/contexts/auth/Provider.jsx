import { useEffect, useReducer } from "react";
import PropTypes from "prop-types";
import axios from "utils/axios";
import { isTokenValid, setSession } from "utils/jwt";
import { AuthContext } from "./context";

const initialState = {
  isAuthenticated: false,
  isLoading: false,
  isInitialized: false,
  errorMessage: null,
  user: null,
};

const reducerHandlers = {
  INITIALIZE: (state, action) => {
    const { isAuthenticated, user } = action.payload;
    return {
      ...state,
      isAuthenticated,
      isInitialized: true,
      user: user || null,
    };
  },

  LOGIN_REQUEST: (state) => {
    return {
      ...state,
      isLoading: true,
      errorMessage: null,
    };
  },

  LOGIN_SUCCESS: (state, action) => {
    const { user } = action.payload;
    return {
      ...state,
      isAuthenticated: true,
      isLoading: false,
      user,
      errorMessage: null,
    };
  },

  LOGIN_ERROR: (state, action) => {
    const { errorMessage } = action.payload;
    return {
      ...state,
      errorMessage,
      isLoading: false,
    };
  },

  LOGOUT: (state) => ({
    ...state,
    isAuthenticated: false,
    user: null,
    errorMessage: null,
  }),
};

const reducer = (state, action) => {
  const handler = reducerHandlers[action.type];
  if (handler) {
    return handler(state, action);
  }
  return state;
};

function createInitialAuthState() {
  try {
    const authToken =
      typeof window !== "undefined"
        ? window.localStorage.getItem("authToken") || window.localStorage.getItem("token")
        : null;
    if (!authToken || !isTokenValid(authToken)) {
      return {
        ...initialState,
        isInitialized: true,
      };
    }
  } catch {
    return {
      ...initialState,
      isInitialized: true,
    };
  }
  return initialState;
}

export function AuthProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, createInitialAuthState);

  useEffect(() => {
    const init = async () => {
      try {
        const authToken = window.localStorage.getItem("authToken") || window.localStorage.getItem("token");
        const refreshToken = window.localStorage.getItem("refreshToken");

        if (authToken && isTokenValid(authToken)) {
          setSession(authToken, refreshToken);
          try {
            const profileRes = await axios.get("/api/user/profile", { skipToast: true });
            const profileData = profileRes.data?.data || profileRes.data;
            const fullName =
              profileData?.name ||
              [profileData?.firstName, profileData?.lastName].filter(Boolean).join(" ").trim() ||
              (profileData?.email ? profileData.email.split("@")[0] : "User");

            dispatch({
              type: "INITIALIZE",
              payload: {
                isAuthenticated: true,
                user: {
                  ...profileData,
                  name: fullName,
                },
              },
            });
          } catch {
            const response = await axios.get("/api/auth/verify", { skipToast: true });
            const data = response.data?.data || response.data;
            const userObj = data?.user || data;
            const fullName =
              userObj?.name ||
              [userObj?.firstName, userObj?.lastName].filter(Boolean).join(" ").trim() ||
              (userObj?.email ? userObj.email.split("@")[0] : "User");

            dispatch({
              type: "INITIALIZE",
              payload: {
                isAuthenticated: true,
                user: {
                  ...userObj,
                  name: fullName,
                },
              },
            });
          }
        } else {
          setSession(null);
          dispatch({
            type: "INITIALIZE",
            payload: {
              isAuthenticated: false,
              user: null,
            },
          });
        }
      } catch {
        setSession(null);
        dispatch({
          type: "INITIALIZE",
          payload: {
            isAuthenticated: false,
            user: null,
          },
        });
      }
    };

    init();
  }, []);

  const login = async ({ email, password }) => {
    dispatch({ type: "LOGIN_REQUEST" });

    try {
      const response = await axios.post("/api/auth/login", {
        email,
        password,
      });

      const data = response.data?.data || response.data;
      const accessToken = data.accessToken || data.token;
      const refreshToken = data.refreshToken;
      const rawUser = data.user || null;
      const fullName =
        rawUser?.name ||
        [rawUser?.firstName, rawUser?.lastName].filter(Boolean).join(" ").trim() ||
        (rawUser?.email ? rawUser.email.split("@")[0] : "User");
      const user = rawUser ? { ...rawUser, name: fullName } : null;

      if (!accessToken) {
        throw new Error("Không nhận được access token từ server");
      }

      setSession(accessToken, refreshToken);

      dispatch({
        type: "LOGIN_SUCCESS",
        payload: {
          user,
        },
      });

      return { success: true, user };
    } catch (err) {
      const message =
        err?.response?.data?.message ||
        err?.message ||
        "Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin.";

      dispatch({
        type: "LOGIN_ERROR",
        payload: {
          errorMessage: { message: Array.isArray(message) ? message.join(", ") : message },
        },
      });

      return { success: false, error: message };
    }
  };

  const signup = async ({ email, password, name }) => {
    dispatch({ type: "LOGIN_REQUEST" });

    try {
      const response = await axios.post("/api/auth/register", {
        email,
        password,
        name,
      });

      const data = response.data?.data || response.data;
      const accessToken = data.accessToken || data.token;
      const refreshToken = data.refreshToken;
      const rawUser = data.user || null;
      const fullName =
        rawUser?.name ||
        [rawUser?.firstName, rawUser?.lastName].filter(Boolean).join(" ").trim() ||
        (rawUser?.email ? rawUser.email.split("@")[0] : "User");
      const user = rawUser ? { ...rawUser, name: fullName } : null;

      if (!accessToken) {
        throw new Error("Không nhận được access token từ server");
      }

      setSession(accessToken, refreshToken);

      dispatch({
        type: "LOGIN_SUCCESS",
        payload: {
          user,
        },
      });

      return { success: true, user };
    } catch (err) {
      const message =
        err?.response?.data?.message ||
        err?.message ||
        "Đăng ký tài khoản thất bại.";

      dispatch({
        type: "LOGIN_ERROR",
        payload: {
          errorMessage: { message: Array.isArray(message) ? message.join(", ") : message },
        },
      });

      return { success: false, error: message };
    }
  };

  const logout = async () => {
    try {
      await axios.post("/api/auth/logout");
    } catch (err) {
      console.warn("Logout error:", err);
    } finally {
      setSession(null);
      dispatch({ type: "LOGOUT" });
    }
  };

  if (!children) {
    return null;
  }

  return (
    <AuthContext
      value={{
        ...state,
        login,
        signup,
        logout,
      }}
    >
      {children}
    </AuthContext>
  );
}

AuthProvider.propTypes = {
  children: PropTypes.node,
};
