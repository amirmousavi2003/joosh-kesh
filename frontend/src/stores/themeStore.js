import { create } from "zustand";

function applyTheme(theme) {
  document.documentElement.classList.toggle("dark", theme === "dark");
  localStorage.setItem("theme", theme);
}

function getInitial() {
  const stored = localStorage.getItem("theme");
  if (stored) return stored;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

const initial = getInitial();
applyTheme(initial); // apply before first render to avoid flash

export const useThemeStore = create((set) => ({
  theme: initial,
  toggleTheme: () =>
    set((s) => {
      const next = s.theme === "light" ? "dark" : "light";
      applyTheme(next);
      return { theme: next };
    }),
}));
