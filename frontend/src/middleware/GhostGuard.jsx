import { Navigate, useLocation, useOutlet } from "react-router";
import { useAuthContext } from "app/contexts/auth/context";
import { HOME_PATH, REDIRECT_URL_KEY } from "constants/app.constant";

export default function GhostGuard() {
  const outlet = useOutlet();
  const { isAuthenticated } = useAuthContext();
  const location = useLocation();

  const rawRedirect = new URLSearchParams(location.search).get(REDIRECT_URL_KEY);
  const safeRedirect =
    rawRedirect && rawRedirect.startsWith("/") ? rawRedirect : null;

  if (isAuthenticated) {
    if (safeRedirect) {
      return <Navigate to={safeRedirect} replace />;
    }
    return <Navigate to={HOME_PATH} replace />;
  }

  return <>{outlet}</>;
}
