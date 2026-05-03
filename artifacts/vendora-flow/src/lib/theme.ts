import { create } from "zustand";

export type Theme = "dark" | "light";

interface ThemeState {
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (t: Theme) => void;
}

function applyTheme(t: Theme) {
  if (t === "dark") {
    document.documentElement.classList.add("dark");
  } else {
    document.documentElement.classList.remove("dark");
  }
}

function hexToHsl(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      case b: h = ((r - g) / d + 4) / 6; break;
    }
  }
  return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

export function applyBrandingColors(primary?: string | null, accent?: string | null) {
  const root = document.documentElement;
  if (primary && /^#[0-9a-fA-F]{6}$/.test(primary)) {
    const hsl = hexToHsl(primary);
    root.style.setProperty("--primary", hsl);
    root.style.setProperty("--ring", hsl);
    root.style.setProperty("--sidebar-primary", hsl);
    localStorage.setItem("vendora_primary_color", primary);
  }
  if (accent && /^#[0-9a-fA-F]{6}$/.test(accent)) {
    const hsl = hexToHsl(accent);
    root.style.setProperty("--accent", hsl);
    localStorage.setItem("vendora_accent_color", accent);
  }
}

const initialTheme = (localStorage.getItem("vendora_theme") as Theme) ?? "dark";
applyTheme(initialTheme);

const storedPrimary = localStorage.getItem("vendora_primary_color");
const storedAccent = localStorage.getItem("vendora_accent_color");
if (storedPrimary || storedAccent) {
  applyBrandingColors(storedPrimary, storedAccent);
}

export const useThemeStore = create<ThemeState>((set) => ({
  theme: initialTheme,
  toggleTheme: () =>
    set((s) => {
      const next: Theme = s.theme === "dark" ? "light" : "dark";
      localStorage.setItem("vendora_theme", next);
      applyTheme(next);
      return { theme: next };
    }),
  setTheme: (t) => {
    localStorage.setItem("vendora_theme", t);
    applyTheme(t);
    set({ theme: t });
  },
}));
