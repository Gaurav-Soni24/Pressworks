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
    queryFn: () => authApi.me().catch((err) => (err.status === 401 ? null : Promise.reject(err))),
    staleTime: 5 * 60_000,
  });

  const setUser = useCallback((next) => queryClient.setQueryData(keys.me, next), [queryClient]);

  useEffect(() => onUnauthorized(() => setUser(null)), [setUser]);

  const login = useCallback(async (credentials) => {
    const signedIn = await authApi.login(credentials);
    queryClient.clear();
    setUser(signedIn);
    return signedIn;
  }, [queryClient, setUser]);

  const register = useCallback(async (details) => {
    const created = await authApi.register(details);
    queryClient.clear();
    setUser(created);
    return created;
  }, [queryClient, setUser]);

  const logout = useCallback(async () => {
    await authApi.logout();
    queryClient.clear();
    setUser(null);
  }, [queryClient, setUser]);

  const value = useMemo(
    () => ({ user: user ?? null, isLoading, isAdmin: user?.role === 'admin', login, register, logout, setUser }),
    [user, isLoading, login, register, logout, setUser],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
