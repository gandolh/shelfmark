import { browserStorage, type PrefsStorage } from "../library/prefs";

export type SourceTab = "similar" | "claude";

const TAB_KEY = "shelfmark.recommendations.tab";

export function readTab(storage: PrefsStorage | null = browserStorage()): SourceTab | null {
  try {
    const value = storage?.getItem(TAB_KEY);
    return value === "similar" || value === "claude" ? value : null;
  } catch {
    return null;
  }
}

export function writeTab(tab: SourceTab, storage: PrefsStorage | null = browserStorage()): void {
  try {
    storage?.setItem(TAB_KEY, tab);
  } catch {
    // Blocked storage: the choice still holds for this visit.
  }
}

export function initialTab(remembered: SourceTab | null, counts: Record<SourceTab, number>): SourceTab {
  if (remembered !== null) return remembered;
  if (counts.similar === 0 && counts.claude > 0) return "claude";
  return "similar";
}
