import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useEffect, useMemo } from 'react';
import { onUnauthorized } from '@/lib/api';
import { keys } from '@/lib/queryClient';
import { authApi } from '@/services';

export const AuthContext = createContext(null);

/**
 * Session state comes from GET /auth/me (the cookie is httpOnly, so the client
 * can't read it). The user's role is whatever the server says it is.
 */
export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const { data: user, isLoading } = useQuery({
    queryKey: keys.me,
    queryFn: () => authApi.me().then((u) => u ?? null).catch((err) => (err.status === 401 ? null : Promise.reject(err))),
    staleTime: 5 * 60_000,
  });

  const setUser = useCallback((next) => queryClient.setQueryData(keys.me, next), [queryClient]);

  // Drop the previous identity's cached data but keep the session query itself:
  // clear() would detach the observer above, leaving the UI on the old user.
  const resetSession = useCallback(
    (next) => {
      queryClient.cancelQueries();
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== keys.me[0] });
      setUser(next);
    },
    [queryClient, setUser],
  );

  useEffect(() => onUnauthorized(() => setUser(null)), [setUser]);

  const login = useCallback(async (credentials) => {
    const signedIn = await authApi.login(credentials);
    resetSession(signedIn);
    return signedIn;
  }, [resetSession]);

  const register = useCallback(async (details) => {
    const created = await authApi.register(details);
    resetSession(created);
    return created;
  }, [resetSession]);

  const loginWithSupabase = useCallback(async (payload) => {
    const signedIn = await authApi.supabaseExchange(payload);
    resetSession(signedIn);
    return signedIn;
  }, [resetSession]);

  const logout = useCallback(async () => {
    await authApi.logout();
    resetSession(null);
  }, [resetSession]);

  const value = useMemo(
    () => ({ user: user ?? null, isLoading, isAdmin: user?.role === 'admin', login, register, loginWithSupabase, logout, setUser }),
    [user, isLoading, login, register, loginWithSupabase, logout, setUser],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
