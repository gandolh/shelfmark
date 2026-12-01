import { useSession, useWardResult, type AuthError, type SessionState } from "../../vendor/ward/ward-auth-react.js";
import { apiUrl } from "../api";
import { accountMessage } from "../auth/messages";
import { authClient } from "../auth/session";
import { clearLibraryCopy } from "../offline/library";
import { clearScanQueue } from "../offline/queueStore";
import { COVER_CACHE } from "../pwa/routes";
import { LOGIN, pathFor } from "../router";
import { openChangePassword } from "./ChangePassword";
import { openChangeUsername } from "./ChangeUsername";
import { openTheme } from "./ThemeDialog";

export class NotYet extends Error {
  constructor(what: string) {
    super(`Not yet: ${what}`);
    this.name = "NotYet";
  }
}

export class AccountActionError extends Error {
  readonly error: AuthError;
  constructor(error: AuthError) {
    super(accountMessage(error));
    this.name = "AccountActionError";
    this.error = error;
  }
}

export interface WardLink {
  available: boolean;
  linked: boolean;
}

export function wardLinkOf(state: SessionState): WardLink {
  return state.status === "signed_in"
    ? { available: state.ward.enabled, linked: state.ward.linked }
    : { available: false, linked: false };
}

export function useWardLink(): WardLink {
  return wardLinkOf(useSession());
}

export function usernameOf(state: SessionState): string {
  return state.status === "signed_in" ? state.user.username : "";
}

export function useUsername(): string {
  return usernameOf(useSession());
}

export async function changeUsername(): Promise<void> {
  openChangeUsername();
}

export async function chooseTheme(): Promise<void> {
  openTheme();
}

export async function changePassword(): Promise<void> {
  openChangePassword();
}

export async function linkWard(currentPassword: string): Promise<void> {
  const result = await authClient().startWardLink(currentPassword);
  if (!result.ok) throw new AccountActionError(result.error);
}

export async function unlinkWard(currentPassword: string): Promise<void> {
  const client = authClient();
  const result = await client.unlinkWard(currentPassword);
  if (!result.ok) throw new AccountActionError(result.error);
  if (client.getState().status === "signed_out") window.location.replace(pathFor(LOGIN));
}

export async function downloadBackup(): Promise<void> {
  let response: Response;
  try {
    response = await fetch(apiUrl("/api/backup"), { credentials: "same-origin" });
  } catch {
    throw new Error("The backup could not be downloaded. Check the connection and try again.");
  }
  if (response.status === 401) {
    window.location.replace(pathFor(LOGIN));
    throw new Error("You are signed out. Sign in and try again.");
  }
  if (!response.ok) throw new Error("The backup could not be made. Try again.");

  const name = /filename="([^"]+)"/.exec(response.headers.get("Content-Disposition") ?? "")?.[1] ?? "shelfmark.db";
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function signOut(): Promise<void> {
  const result = await authClient().logout();
  if (!result.ok) throw new Error(accountMessage(result.error));
  try {
    if (typeof caches !== "undefined") await caches.delete(COVER_CACHE.name);
  } catch {
    // Nothing to do: the reload below still ends the session's page.
  }
  await clearLibraryCopy();
  await clearScanQueue();
  window.location.replace(pathFor(LOGIN));
}

export function useWardNotice(): { message: string; failed: boolean; clear: () => void } {
  const { result, error, clear } = useWardResult();
  if (error !== undefined) return { message: accountMessage(error), failed: true, clear };
  const message = result === "linked" ? "Ward is linked. You can sign in with Ward now." : "";
  return { message, failed: false, clear };
}
