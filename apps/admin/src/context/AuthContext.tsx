import { createContext, useContext, useState, type ReactNode } from 'react';

interface AuthCtx {
  email: string | null;
  login: (email: string) => void;
  logout: () => void;
}

const KEY = 'admin_auth_email';
const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [email, setEmail] = useState<string | null>(() => localStorage.getItem(KEY));

  const login = (e: string) => {
    localStorage.setItem(KEY, e);
    setEmail(e);
  };

  const logout = () => {
    localStorage.removeItem(KEY);
    setEmail(null);
  };

  return <Ctx.Provider value={{ email, login, logout }}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAuth outside AuthProvider');
  return ctx;
}