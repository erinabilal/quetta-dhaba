import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from './backends';
import { MODE } from './config';

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    api.getSession()
      .then(setSession)
      .catch(() => setSession(null))
      .finally(() => setReady(true));
  }, []);

  const login = useCallback(async (user, pass) => {
    const s = await api.login(user, pass);
    setSession(s);
    return s;
  }, []);

  const logout = useCallback(async () => {
    await api.logout();
    setSession(null);
  }, []);

  const value = useMemo(
    () => ({ session, ready, login, logout, mode: MODE, role: session?.role ?? null }),
    [session, ready, login, logout],
  );
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}
