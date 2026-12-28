import { createContext, useContext, useState, type ReactNode } from 'react';
import type { Area, UserRole } from '@mono/types';

interface AuthCtx {
  email: string | null;
  role: UserRole;
  area: Area | null;
  login: (email: string, role?: UserRole, area?: Area | null) => void;
  logout: () => void;
}

const KEY_EMAIL = 'admin_auth_email';
const KEY_ROLE = 'admin_auth_role';
const KEY_AREA = 'admin_auth_area';

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [email, setEmail] = useState<string | null>(() => localStorage.getItem(KEY_EMAIL));
  const [role, setRole] = useState<UserRole>(
    () => (localStorage.getItem(KEY_ROLE) as UserRole | null) ?? 'ADMIN'
  );
  const [area, setArea] = useState<Area | null>(
    () => (localStorage.getItem(KEY_AREA) as Area | null) || null
  );

  const login = (e: string, r: UserRole = 'ADMIN', a: Area | null = null) => {
    localStorage.setItem(KEY_EMAIL, e);
    localStorage.setItem(KEY_ROLE, r);
    if (a) {
      localStorage.setItem(KEY_AREA, a);
    } else {
      localStorage.removeItem(KEY_AREA);
    }
    setEmail(e);
    setRole(r);
    setArea(a);
  };

  const logout = () => {
    localStorage.removeItem(KEY_EMAIL);
    localStorage.removeItem(KEY_ROLE);
    localStorage.removeItem(KEY_AREA);
    setEmail(null);
    setRole('ADMIN');
    setArea(null);
  };

  return (
    <Ctx.Provider value={{ email, role, area, login, logout }}>
      {children}
    </Ctx.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAuth outside AuthProvider');
  return ctx;
}
