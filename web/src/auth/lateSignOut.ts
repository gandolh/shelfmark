import { API_BASE } from "../base";
import { notify } from "../components/ui/Toast";
import { clearLibraryCopy } from "../offline/library";
import { clearScansOf } from "../offline/queueStore";
import { COVER_CACHE } from "../pwa/routes";
import { forgetSignOut, signingOut } from "./device";

export const AUTH_BASE_PATH = `${API_BASE}/auth`;
export const SESSION_URL = `${AUTH_BASE_PATH}/session`;
export const LOGOUT_URL = `${AUTH_BASE_PATH}/logout`;

/** With any other reason the server refuses the session and keeps it: it can't ask Ward now, and it works again later. */
export function endsSession(reason: string | undefined): boolean {
  return reason === undefined || reason === "ward_session_ended";
}

const TURN = "shelfmark.sign-out";

/** Without the browser's locks two tabs can both send the sign-out, which ends the same session twice. */
export function oneTabAtATime<T>(signal: AbortSignal, work: () => Promise<T>): Promise<T> {
  return "locks" in navigator ? navigator.locks.request(TURN, { signal }, work) : work();
}

async function clearDeviceOf(person: string | null): Promise<void> {
  try {
    if (typeof caches !== "undefined") await caches.delete(COVER_CACHE.name);
  } catch {
    // Nothing to do: the rest still goes.
  }
  await clearLibraryCopy();
  await clearScansOf(person);
}

/** Clears the device once the server has heard the sign-out. No answer and a server error leave it to be sent again. */
async function sendSignOut(person: string | null, init: RequestInit): Promise<Response> {
  const response = await fetch(LOGOUT_URL, init);
  if (response.ok) await clearDeviceOf(person);
  // A refusal ends it too: nothing may keep the app closed for good.
  if (response.status < 500) forgetSignOut();
  if (response.status >= 400 && response.status < 500)
    notify({ title: "The server refused the sign-out. You're still signed in.", timeout: 10_000 });
  return response;
}

interface SessionBody {
  user: { id: string } | null;
  reason?: string;
}

/**
 * Finishes a sign-out that the server hasn't heard, and returns its answer if one was sent. Somebody else can have
 * signed in since, through Ward or in another tab. Their session has replaced the old one, so it isn't ended. Throws,
 * and keeps the sign-out, when the server can't be reached or can't say whose session it is.
 */
export async function settleSignOut(signal: AbortSignal): Promise<Response | undefined> {
  const person = signingOut();
  if (person === null) return undefined;
  const init: RequestInit = { credentials: "same-origin", headers: { accept: "application/json" }, signal };
  const answer = await fetch(SESSION_URL, init);
  if (!answer.ok) throw new Error(`The session answered ${answer.status}.`);
  const { user, reason } = (await answer.json()) as SessionBody;
  if (user === null && !endsSession(reason)) throw new Error("The server can't say whose session it is.");
  if (user?.id !== person) {
    await clearDeviceOf(person);
    forgetSignOut();
    return undefined;
  }
  const response = await sendSignOut(person, { ...init, method: "POST" });
  if (response.status >= 500) throw new Error(`The sign-out answered ${response.status}.`);
  return response;
}

/**
 * For a press on Sign out. It is sent at once, unless another tab has its turn: that one can be signing somebody else
 * in, so after the wait the server is asked whose session it is.
 */
export async function pressedSignOut(
  person: string | null,
  init: RequestInit | undefined,
  signal: AbortSignal,
): Promise<Response> {
  const send = () => sendSignOut(person, { ...init, signal });
  if (!("locks" in navigator)) return send();
  const atOnce = await navigator.locks.request(TURN, { ifAvailable: true }, (lock) => (lock === null ? null : send()));
  if (atOnce !== null) return atOnce;
  const settled = await oneTabAtATime(signal, () => settleSignOut(signal));
  return settled ?? new Response(null, { status: 204 });
}

/** `settleSignOut` for one tab at a time. The next one finds nothing left to do. */
export async function finishSignOut(signal: AbortSignal): Promise<void> {
  if (signingOut() !== null) await oneTabAtATime(signal, () => settleSignOut(signal));
}
