import { PERSON_HEADER } from "@shelfmark/shared";
import { API_BASE } from "../base";
import { notify } from "../components/ui/Toast";
import { clearLibraryCopy, loadLibraryCopy } from "../offline/library";
import { clearScansOf } from "../offline/queueStore";
import { COVER_CACHE } from "../pwa/routes";
import { deviceMark, forgetSignOut, personOf, signingOut } from "./device";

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

/** `fetch` is done when the headers are in. This also reads the body, so a limit or a turn lasts until then. */
export async function fetchWhole(url: string, init: RequestInit): Promise<Response> {
  const response = await fetch(url, init);
  return whole(response);
}

async function whole(response: Response): Promise<Response> {
  return new Response((await response.text()) || null, { status: response.status });
}

async function clearDeviceOf(person: string | null): Promise<void> {
  try {
    if (typeof caches !== "undefined") await caches.delete(COVER_CACHE.name);
  } catch {
    // Nothing to do: the rest still goes.
  }
  // A copy under the mark of somebody who has signed in since is theirs.
  const signedIn = personOf(deviceMark());
  if (signedIn === null || signedIn === person || (await loadLibraryCopy()) === null) await clearLibraryCopy();
  await clearScansOf(person);
}

/** For a sign-out whose session is gone without it. */
export async function letGo(person: string): Promise<void> {
  await clearDeviceOf(person);
  forgetSignOut(person);
}

/**
 * Clears the device once the server has heard the sign-out. No answer and a server error leave it to be sent again. A
 * 409 says that the session is somebody else's, who has taken this person's place, so nothing is left to end.
 */
async function sendSignOut(person: string | null, init: RequestInit): Promise<Response> {
  const headers = new Headers(init.headers);
  if (person !== null) headers.set(PERSON_HEADER, person);
  const response = await fetch(LOGOUT_URL, { ...init, headers });
  if (response.status === 409 && person !== null) {
    await letGo(person);
    return new Response(null, { status: 204 });
  }
  if (response.ok) await clearDeviceOf(person);
  // A refusal ends it too, also one whose text never comes: nothing may keep the app closed for good.
  if (response.status < 500 && person !== null) forgetSignOut(person);
  if (response.status >= 400 && response.status < 500)
    notify({ title: "The server refused the sign-out. You're still signed in.", timeout: 10_000 });
  return whole(response);
}

interface SessionBody {
  user: { id: string } | null;
  reason?: string;
}

/** A sign-out that waits on, because the server can't ask Ward whose session it is. */
export interface KeptSignOut {
  person: string;
  /** What the server said of the session. */
  answer: Response;
  reason: string | undefined;
}

/** What became of a sign-out that waited. Both are missing when there was none, or when its session was gone already. */
export interface Settled {
  /** The answer to it. */
  sent?: Response;
  kept?: KeptSignOut;
}

/**
 * Finishes a sign-out that the server hasn't heard, and throws when it still can't be reached. Somebody else can have
 * signed in since, through Ward or in another tab. Their session has replaced the old one, so it isn't ended.
 */
export async function settleSignOut(signal: AbortSignal): Promise<Settled> {
  const person = signingOut();
  if (person === null) return {};
  const init: RequestInit = { credentials: "same-origin", headers: { accept: "application/json" }, signal };
  const answer = await fetchWhole(SESSION_URL, init);
  if (!answer.ok) throw new Error(`The session answered ${answer.status}.`);
  const { user, reason } = (await answer.clone().json()) as SessionBody;
  if (user === null && !endsSession(reason)) return { kept: { person, answer, reason } };
  if (user?.id !== person) {
    await letGo(person);
    return {};
  }
  const response = await sendSignOut(person, { ...init, method: "POST" });
  if (response.status >= 500) throw new Error(`The sign-out answered ${response.status}.`);
  return { sent: response };
}

/** For a request that has to wait for a kept sign-out: the server's own answer when it needs Ward and can't ask it. */
export function wardRefusal({ reason }: KeptSignOut): Response {
  return Response.json({ error: reason }, { status: 503 });
}

/** Null when another tab has its turn. */
async function sendAtOnce(person: string | null, init: RequestInit): Promise<Response | null> {
  const send = () => sendSignOut(person, init);
  if (!("locks" in navigator)) return send();
  return navigator.locks.request(TURN, { ifAvailable: true }, (lock) => (lock === null ? null : send()));
}

/**
 * For a press on Sign out. The session can be somebody else's when another sign-in has replaced the page's own, or when
 * another tab has its turn, since that one can be signing somebody in. Then the server is asked first.
 */
export async function pressedSignOut(
  { person, isReplaced }: { person: string | null; isReplaced: boolean },
  init: RequestInit & { signal: AbortSignal },
): Promise<Response> {
  const atOnce = isReplaced ? null : await sendAtOnce(person, init);
  if (atOnce !== null) return atOnce;
  const { sent, kept } = await oneTabAtATime(init.signal, () => settleSignOut(init.signal));
  if (kept !== undefined) return wardRefusal(kept);
  return sent ?? new Response(null, { status: 204 });
}

/** `settleSignOut` for one tab at a time. The next one finds nothing left to do. */
export async function finishSignOut(signal: AbortSignal): Promise<Settled> {
  return signingOut() === null ? {} : oneTabAtATime(signal, () => settleSignOut(signal));
}
