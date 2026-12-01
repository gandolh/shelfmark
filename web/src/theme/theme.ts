import { useSyncExternalStore } from "react";
import { browserStorage, type PrefsStorage } from "../library/prefs";

export type Theme = "light" | "dark" | "system";

export const THEMES: readonly { value: Theme; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
];

export const THEME_KEY = "shelfmark.theme";

export function isTheme(value: unknown): value is Theme {
  return value === "light" || value === "dark" || value === "system";
}

export function resolveTheme(choice: Theme, systemPrefersDark: boolean): "light" | "dark" {
  if (choice === "system") return systemPrefersDark ? "dark" : "light";
  return choice;
}

export function readTheme(storage: PrefsStorage | null = browserStorage()): Theme {
  try {
    const value = storage?.getItem(THEME_KEY);
    return isTheme(value) ? value : "light";
  } catch {
    return "light";
  }
}

export function writeTheme(theme: Theme, storage: PrefsStorage | null = browserStorage()): boolean {
  try {
    if (storage === null) return false;
    storage.setItem(THEME_KEY, theme);
    return true;
  } catch {
    return false;
  }
}

let current: Theme = typeof window === "undefined" ? "light" : readTheme();
const listeners = new Set<() => void>();

export function setTheme(theme: Theme): void {
  current = theme;
  document.documentElement.dataset.theme = theme;
  writeTheme(theme);
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useTheme(): Theme {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => "light",
  );
}
