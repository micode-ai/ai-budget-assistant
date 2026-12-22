"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  type AdminUser,
  getUser,
  isAuthenticated,
  login as authLogin,
  loginTwoFactor as authLoginTwoFactor,
  logout as authLogout,
} from "@/lib/auth";

interface AuthContextValue {
  user: AdminUser | null;
  loading: boolean;
  /** Resolves to a challenge token when a two-factor code is needed. */
  login: (email: string, password: string) => Promise<string | null>;
  loginTwoFactor: (challengeToken: string, code: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (isAuthenticated()) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is client-only, can't read during SSR render
      setUser(getUser());
    } else if (pathname !== "/login") {
      router.replace("/login");
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- same reason
    setLoading(false);
  }, [pathname, router]);

  const login = useCallback(
    async (email: string, password: string) => {
      const result = await authLogin(email, password);
      if ("twoFactorRequired" in result) return result.challengeToken;
      setUser(result);
      router.replace("/");
      return null;
    },
    [router]
  );

  const loginTwoFactor = useCallback(
    async (challengeToken: string, code: string) => {
      setUser(await authLoginTwoFactor(challengeToken, code));
      router.replace("/");
    },
    [router]
  );

  const logout = useCallback(() => {
    setUser(null);
    authLogout();
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, loginTwoFactor, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
