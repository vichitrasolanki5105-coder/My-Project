import { useEffect } from "react";
import { getAuthToken } from "../utils/api";

/**
 * Guards protected pages (Dashboard, InterviewSetup, InterviewPage) by verifying
 * both authenticated user state and a live JWT token in sessionStorage.
 */
export default function ProtectedRoute({ user, onUnauthorized, children }) {
  const isAuthenticated = Boolean(user && getAuthToken());

  useEffect(() => {
    if (!isAuthenticated && onUnauthorized) {
      onUnauthorized();
    }
  }, [isAuthenticated, onUnauthorized]);

  if (!isAuthenticated) {
    return null;
  }

  return children;
}
