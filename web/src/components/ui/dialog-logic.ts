export interface CloseDetails {
  reason: string;
  event: Event;
}

export interface CloseOptions {
  pending?: boolean;
  dismissOnBackdrop?: boolean;
}

export function closeAllowed(
  details: CloseDetails,
  { pending = false, dismissOnBackdrop = false }: CloseOptions,
): boolean {
  if (pending) return false;
  if (details.reason === "escape-key" && details.event.defaultPrevented) return false;
  if (details.reason === "outside-press" && !dismissOnBackdrop) return false;
  return true;
}

export const INITIAL_FOCUS_ORDER = [
  "[data-autofocus]",
  "input:not([type=hidden]):not(:disabled), textarea:not(:disabled), select:not(:disabled)",
  "[data-dialog-actions] button:not(:disabled)",
] as const;

export function pickInitialFocus<T>(find: (selector: string) => T | null): T | null {
  for (const selector of INITIAL_FOCUS_ORDER) {
    const found = find(selector);
    if (found !== null) return found;
  }
  return null;
}
