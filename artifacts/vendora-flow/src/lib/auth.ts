import { create } from "zustand";

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: string;
  departmentId?: number;
  departmentName?: string;
  status: string;
  avatarUrl?: string;
  createdAt: string;
  lastLogin?: string;
  lastSeen?: string;
  isOnline?: boolean;
}

interface AuthState {
  user: AuthUser | null;
  isAuthenticated: boolean;
  setUser: (user: AuthUser | null) => void;
  login: (access: string, refresh: string, user: AuthUser) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: !!localStorage.getItem("vendora_access"),
  setUser: (user) => set({ user }),
  login: (access, refresh, user) => {
    localStorage.setItem("vendora_access", access);
    localStorage.setItem("vendora_refresh", refresh);
    set({ user, isAuthenticated: true });
  },
  logout: () => {
    localStorage.removeItem("vendora_access");
    localStorage.removeItem("vendora_refresh");
    set({ user: null, isAuthenticated: false });
  },
}));
