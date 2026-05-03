import { useEffect } from "react";
import { useAuthStore } from "@/lib/auth";
import { setAuthTokenGetter, useGetMe } from "@workspace/api-client-react";
import { useLocation } from "wouter";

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

  return <>{children}</>;
}
