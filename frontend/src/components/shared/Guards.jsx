import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { PageSpinner } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';

/** Requires a session; remembers where the visitor was going. */
export function RequireAuth({ children }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  if (isLoading) return <PageSpinner />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  return children ?? <Outlet />;
}

/**
 * Role gate for the admin console. This is UX only — every admin endpoint is
 * independently protected by role checks on the server.
 */
export function RequireRole({ role, children }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  if (isLoading) return <PageSpinner />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />;
  if (user.role !== role) return <Navigate to="/account" replace />;
  return children ?? <Outlet />;
}

/** Signed-in users skip the login and register pages. */
export function GuestOnly({ children }) {
  const { user, isLoading } = useAuth();
  if (isLoading) return <PageSpinner />;
  if (user) return <Navigate to={user.role === 'admin' ? '/admin' : '/account'} replace />;
  return children;
}
