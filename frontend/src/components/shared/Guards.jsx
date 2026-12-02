import { Navigate, Outlet, useLocation, useSearchParams } from 'react-router-dom';
import { homeFor, safeNext } from '@/features/auth/lib';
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

/** Signed-in users skip the login and register pages (honouring a safe ?next=). */
export function GuestOnly({ children }) {
  const { user, isLoading } = useAuth();
  const [params] = useSearchParams();
  if (isLoading) return <PageSpinner />;
  if (user) return <Navigate to={safeNext(params.get('next')) ?? homeFor(user)} replace />;
  return children;
}
