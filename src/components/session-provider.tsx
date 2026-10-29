"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api-client";
import { navigate } from "@/lib/router";
import type { Role, SessionUser } from "@/lib/types";

interface SessionContextValue {
  user: SessionUser | null;
  loading: boolean;
  refresh: () => Promise<SessionUser | null>;
  setUser: (user: SessionUser | null) => void;
  logout: () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const refresh = useCallback(async () => {
    try {
      const data = await api<{ user: SessionUser | null }>("/api/auth/me");
      setUser(data.user);
      return data.user;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Gracefully handle expired sessions raised by the API client.
  useEffect(() => {
    const onExpired = () => {
      setUser(null);
      toast({
        title: "Session expired",
        description: "Please sign in again to continue.",
        variant: "destructive",
      });
      navigate("/login");
    };
    window.addEventListener("session-expired", onExpired);
    return () => window.removeEventListener("session-expired", onExpired);
  }, [toast]);

  const logout = useCallback(async () => {
    try {
      await api("/api/auth/logout", { method: "POST" });
    } catch {
      /* ignore network errors on logout */
    }
    setUser(null);
    toast({ title: "Signed out", description: "See you at the next cup." });
    navigate("/");
  }, [toast]);

  const value = useMemo(
    () => ({ user, loading, refresh, setUser, logout }),
    [user, loading, refresh, logout]
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used within <SessionProvider>");
  return ctx;
}

/** Redirects to login (or home) when the session role is not permitted. */
export function useRequireRole(...roles: Role[]) {
  const { user, loading } = useSession();
  const { toast } = useToast();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      toast({ title: "Sign in required", description: "Please sign in to view that page." });
      navigate(`/login?next=${encodeURIComponent(window.location.hash.replace(/^#/, ""))}`);
    } else if (roles.length > 0 && !roles.includes(user.role)) {
      toast({
        title: "Access denied",
        description: "You do not have permission to view that page.",
        variant: "destructive",
      });
      navigate("/");
    }
  }, [user, loading]);

  return { user, loading, allowed: !loading && !!user && (roles.length === 0 || roles.includes(user.role)) };
}
