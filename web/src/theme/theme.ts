import { createThemeStore, type Theme } from "../../vendor/theme/theme.js";

export { isTheme, type Theme } from "../../vendor/theme/theme.js";

export const THEMES: readonly { value: Theme; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
];

export function resolveTheme(choice: Theme, systemPrefersDark: boolean): "light" | "dark" {
  if (choice === "system") return systemPrefersDark ? "dark" : "light";
  return choice;
}

export const { getTheme, setTheme, useTheme } = createThemeStore({ app: "shelfmark" });
