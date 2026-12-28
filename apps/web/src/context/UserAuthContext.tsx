import { createContext, useContext, useState, type ReactNode } from "react";
import { updateUserProfile, userLogin, userSignup } from "@mono/api-client";
import type { Area, User } from "@mono/types";

const USER_KEY = "ms_user";
const PHONE_KEY = "ms_last_phone";

interface UserAuthContextValue {
  user: User | null;
  login: (email: string, password: string) => Promise<User>;
  signup: (data: {
    name: string;
    email: string;
    phone: string;
    area: Area;
    password: string;
  }) => Promise<User>;
  updateProfile: (data: {
    name?: string;
    phone?: string;
    address?: string;
    area?: Area;
  }) => Promise<User>;
  logout: () => void;
}

const UserAuthContext = createContext<UserAuthContextValue | null>(null);

function readStoredUser(): User | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

export function UserAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(readStoredUser);

  const saveSession = (nextUser: User) => {
    setUser(nextUser);
    localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    if (nextUser.phone) {
      localStorage.setItem(PHONE_KEY, nextUser.phone);
    }
  };

  const login = async (email: string, password: string) => {
    const res = await userLogin(email, password);
    saveSession(res.user);
    return res.user;
  };

  const signup = async (data: {
    name: string;
    email: string;
    phone: string;
    area: Area;
    password: string;
  }) => {
    const res = await userSignup(data);
    saveSession(res.user);
    return res.user;
  };

  const updateProfile = async (data: {
    name?: string;
    phone?: string;
    address?: string;
    area?: Area;
  }) => {
    if (!user) throw new Error("Not logged in");
    const res = await updateUserProfile(user.id, data);
    saveSession(res.user);
    return res.user;
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(PHONE_KEY);
    localStorage.removeItem("ms_cart");
  };

  return (
    <UserAuthContext.Provider
      value={{ user, login, signup, updateProfile, logout }}
    >
      {children}
    </UserAuthContext.Provider>
  );
}

export function useUserAuth() {
  const ctx = useContext(UserAuthContext);
  if (!ctx) throw new Error("useUserAuth must be used inside UserAuthProvider");
  return ctx;
}
