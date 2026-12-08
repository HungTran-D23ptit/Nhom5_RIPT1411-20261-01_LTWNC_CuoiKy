// Import Dependencies
import { Navigate, useLocation, useOutlet } from "react-router";

// Local Imports
import { useAuthContext } from "app/contexts/auth/context";
import { GHOST_ENTRY_PATH, REDIRECT_URL_KEY } from "../constants/app.constant";

// ----------------------------------------------------------------------

export default function AuthGuard() {
  const outlet = useOutlet();
  const { isAuthenticated } = useAuthContext();

  const location = useLocation();

  if (!isAuthenticated) {
    const redirect = new URLSearchParams({
      [REDIRECT_URL_KEY]: `${location.pathname}${location.search}${location.hash}`,
    });
    return (
      <Navigate
        to={`${GHOST_ENTRY_PATH}?${redirect.toString()}`}
        replace
      />
    );
  }

  return <>{outlet}</>;
}
