import { useEffect } from "react";
import { useAuthStore } from "@/lib/auth";
import { setAuthTokenGetter, useGetMe } from "@workspace/api-client-react";
import { useLocation } from "wouter";
import { applyBrandingColors } from "@/lib/theme";

const BASE_URL = (import.meta.env.BASE_URL ?? "").replace(/\/$/, "");

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, setUser, logout } = useAuthStore();
  const [, setLocation] = useLocation();

  useEffect(() => {
    setAuthTokenGetter(() => {
      return localStorage.getItem("vendora_access");
    });
  }, []);

  const { data: user, isError } = useGetMe({
    query: { enabled: isAuthenticated, retry: false } as any,
  });

  useEffect(() => {
    if (user) setUser(user as any);
  }, [user, setUser]);

  useEffect(() => {
    if (isError) {
      logout();
      setLocation("/login");
    }
  }, [isError, logout, setLocation]);

  useEffect(() => {
    if (!isAuthenticated) return;
    const token = localStorage.getItem("vendora_access");
    if (!token) return;
    fetch(`${BASE_URL}/api/settings`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => {
        if (s) {
          applyBrandingColors(s.primaryColor, s.accentColor);
        }
      })
      .catch(() => {});
  }, [isAuthenticated]);

  return <>{children}</>;
}
