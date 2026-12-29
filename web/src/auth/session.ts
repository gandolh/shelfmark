import { configureAuth, getAuthClient, type AuthClient, type SessionState } from "../../vendor/ward/ward-auth-react.js";
import { holdCalls, onSignedOut } from "../api";
import { appBase } from "../base";
import { clearLibraryCopy, loadLibraryCopy } from "../offline/library";
import { forgetScans } from "../offline/queueStore";
import { LIBRARY, matchRoute, pathFor, type Route } from "../router";
import { deviceMark, dropMark, dropMarkOf, keepSignOut, personOf, setMark, signingOut } from "./device";
import {
  AUTH_BASE_PATH,
  endsSession,
  fetchWhole,
  finishSignOut,
  letGo,
  LOGOUT_URL,
  oneTabAtATime,
  pressedSignOut,
  SESSION_URL,
  settleSignOut,
  wardRefusal,
} from "./lateSignOut";

const LOGIN_URL = `${AUTH_BASE_PATH}/login`;
const WARD_URL = `${AUTH_BASE_PATH}/ward/start`;

/** The page waits this long for the session. An older request that has no answer yet can be given up for a new one. */
export const PATIENCE_MS = 5_000;

/** A request about the session is given up after this. An answer that comes earlier is used, also after `PATIENCE_MS`. */
export const GIVE_UP_MS = 30_000;

let asking: { stop: AbortController; since: number } | null = null;

/** For the session and the sign-out: tells the page after five seconds, and is given up after thirty. */
async function patiently(ask: (signal: AbortSignal) => Promise<Response>): Promise<Response> {
  const request = { stop: new AbortController(), since: Date.now() };
  asking = request;
  const patience = setTimeout(() => publish({ waited: true }), PATIENCE_MS);
  const limit = setTimeout(() => {
    // This one first: `asking` can be a newer request by now, which waits for this one's turn to end.
    request.stop.abort();
    if (document.visibilityState === "visible") void askSession();
  }, GIVE_UP_MS);
  try {
    return await ask(request.stop.signal);
  } finally {
    clearTimeout(patience);
    clearTimeout(limit);
    if (asking === request) asking = null;
  }
}

async function fetchSession(init: RequestInit | undefined, signal: AbortSignal): Promise<Response> {
  const mark = deviceMark();
  const { kept } = await finishSignOut(signal);
  // Not asked again for a kept one: Ward can be back by now, and that answer would open the app of the one who left.
  const answer = kept?.answer ?? (await fetchWhole(SESSION_URL, { ...init, signal }));
  // When another tab signed out or in meanwhile, this answer can be from before that.
  return deviceMark() === mark ? answer : fetchSession(init, signal);
}

/** Set by a password sign-in, whose session gets a mark of its own, also when the last one was the same person's. */
let isNewSession = false;

/**
 * The new session gets no late sign-out: one that waits is settled first, and no other tab sends one meanwhile. The
 * turn lasts until the whole answer is in, because the cookie comes first.
 */
function signIn(init: RequestInit | undefined): Promise<Response> {
  const signal = AbortSignal.timeout(GIVE_UP_MS);
  return oneTabAtATime(signal, async () => {
    const { kept } = await settleSignOut(signal);
    const answer = await fetchWhole(LOGIN_URL, { ...init, signal });
    isNewSession = answer.ok;
    // The server ends the session that the new one replaces, so nothing is left to send.
    if (answer.ok && kept !== undefined) await letGo(kept.person);
    return answer;
  });
}

/** Set by a press on Sign out, when the mark was another one than the page's: somebody has signed in since. */
let isReplaced = false;

/**
 * Set by the answer to a press on Sign out. It ends one session and doesn't say whose the device is now, so somebody
 * else's mark stays. An answer that nobody is signed in says it of everybody. Only the next end of a session clears the
 * flag, which is enough because the page is loaded anew after a sign-out: a change that keeps the page has to clear it.
 */
let isPressAnswer = false;

/** Set when a change to the account met a 401. The client takes any for the end of the session, and drops the reason. */
let unsure = false;

async function send(input: RequestInfo | URL, init: RequestInit | undefined): Promise<Response> {
  unsure = false;
  switch (input) {
    case SESSION_URL:
      return patiently((signal) => fetchSession(init, signal));
    case LOGOUT_URL: {
      const press = { person: facts.signingOut, isReplaced };
      const answer = await patiently((signal) => pressedSignOut(press, { ...init, signal }));
      isPressAnswer = answer.ok;
      return answer;
    }
    case LOGIN_URL:
      return signIn(init);
    case WARD_URL: {
      const { kept } = await finishSignOut(AbortSignal.timeout(GIVE_UP_MS));
      if (kept !== undefined) return wardRefusal(kept);
    }
  }
  const response = await fetch(input, init);
  unsure = response.status === 401;
  return response;
}

configureAuth({ basePath: AUTH_BASE_PATH, fetch: send });

export function authClient(): AuthClient {
  return getAuthClient();
}

onSignedOut(() => {
  void authClient()
    .refresh()
    .catch(() => undefined);
});

/** What the gate needs beside the session's status. */
export interface DeviceFacts {
  /** The session, or a sign-out, hadn't been answered after five seconds. */
  waited: boolean;
  mark: string | null;
  /** Who pressed Sign out here, in any tab, while the server hasn't heard it. The app is closed until then. */
  signingOut: string | null;
  /**
   * The server's last answer left a sign-out waiting, since it can't ask Ward whose session it is. The sign-in page is
   * open meanwhile, for a password.
   */
  keptForWard: boolean;
  /** Undefined until it was looked for. */
  hasCopy: boolean | undefined;
  /** Somebody signed in on this page and didn't sign out, so it is open. */
  open: boolean;
  /** Somebody chose the copy on the sign-in page, while the server can't ask Ward about their session. */
  usingCopy: boolean;
}

let facts: DeviceFacts = {
  waited: false,
  mark: deviceMark(),
  signingOut: signingOut(),
  keptForWard: false,
  hasCopy: undefined,
  open: false,
  usingCopy: false,
};
/**
 * Whose lists, search and ticked books this page holds in memory. Kept when the session is over, so that somebody
 * else's sign-in starts the page over.
 */
let person = personOf(facts.mark);
let held = false;
let readingCopy = false;
const factListeners = new Set<() => void>();

export function deviceFacts(): DeviceFacts {
  return facts;
}

export function onDeviceFacts(listener: () => void): () => void {
  factListeners.add(listener);
  return () => {
    factListeners.delete(listener);
  };
}

function isPaused(state: SessionState): boolean {
  return state.status === "signed_out" && !endsSession(state.reason);
}

function publish(change: Partial<DeviceFacts>): void {
  facts = { ...facts, ...change };
  const state = authClient().getState();
  const unanswered = state.status === "error" || (state.status === "loading" && facts.waited) || isPaused(state);
  held = facts.signingOut !== null || (unanswered && !facts.open);
  holdCalls(held);
  if (unanswered && facts.mark !== null && facts.hasCopy === undefined && !readingCopy) void lookForCopy();
  for (const listener of factListeners) listener();
}

async function lookForCopy(): Promise<void> {
  const { mark } = facts;
  readingCopy = true;
  const copy = await loadLibraryCopy();
  readingCopy = false;
  publish(facts.mark === mark ? { hasCopy: copy !== null } : {});
}

/** For somebody whose session the server can't check now: the app as it is without a network. */
export function openTheCopy(): void {
  publish({ usingCopy: true });
}

/** A new page has nobody's lists and none on their way, and asks who is signed in. Until then this one sends nothing. */
function startOver(): void {
  holdCalls(true);
  window.location.reload();
}

function signedIn(id: string): void {
  const mark = deviceMark();
  // Another tab signed out, or somebody else in, and this page hasn't followed yet.
  if (facts.mark !== null && mark !== facts.mark) return startOver();
  if (isNewSession || personOf(mark) !== id) {
    isNewSession = false;
    if (mark !== null) {
      void clearLibraryCopy();
      forgetScans();
    }
    setMark(id);
  }
  if (person !== null && person !== id) return startOver();
  person = id;
  publish({ mark: deviceMark(), signingOut: null, hasCopy: undefined, open: true, usingCopy: false });
}

function sessionEnded(): void {
  // The press has dropped its person's mark, and the sign-out their copy. What is there now is somebody else's.
  if (isPressAnswer) isPressAnswer = false;
  else {
    dropMark();
    void clearLibraryCopy();
  }
  forgetScans();
  publish({
    mark: deviceMark(),
    signingOut: null,
    keptForWard: false,
    hasCopy: undefined,
    open: false,
    usingCopy: false,
  });
}

let lastState: SessionState = authClient().getState();
authClient().subscribe(() => {
  const state = authClient().getState();
  // The client also tells about other things, and an old answer must not set the mark again.
  if (state === lastState) return;
  lastState = state;
  if (state.status === "signed_in") signedIn(state.user.id);
  else if (state.status !== "signed_out") publish({ signingOut: signingOut() });
  else if (unsure) {
    unsure = false;
    publish({ open: false });
    void askSession();
  } else if (endsSession(state.reason)) sessionEnded();
  else {
    // The books of this page are gone, and its mark and its copy stay.
    const leaving = signingOut();
    if (leaving !== null) forgetScans();
    publish({ signingOut: leaving, keptForWard: leaving !== null, open: false });
  }
});

/** Asks who is signed in. A request that got no answer in five seconds is given up first. */
export async function askSession(): Promise<void> {
  const refresh = () =>
    authClient()
      .refresh()
      .catch(() => undefined);
  if (asking !== null && Date.now() - asking.since >= PATIENCE_MS) {
    asking.stop.abort();
    // The client shares one request, so the old one has to end before a new one can start.
    await refresh();
  }
  await refresh();
}

/**
 * For "Try again" on a page that opened before the session answered: asks for the session, and waits five seconds at
 * most. Undefined when there is nothing to wait for.
 */
export function sessionFirst(): Promise<void> | undefined {
  if (!held) return undefined;
  return Promise.race([askSession(), new Promise<void>((done) => setTimeout(done, PATIENCE_MS))]);
}

/**
 * For a press on Sign out, before its request: closes the app in every tab until the server has heard it. A session
 * answer on its way could open it again, so that request goes too.
 */
export function forgetDevice(): void {
  const state = authClient().getState();
  const leaving = state.status === "signed_in" ? state.user.id : personOf(facts.mark);
  isReplaced = deviceMark() !== facts.mark;
  if (leaving !== null) {
    // First the sign-out, then the mark: a tab that sees the mark go must know why.
    keepSignOut(leaving);
    dropMarkOf(leaving);
  }
  asking?.stop.abort();
  publish({ mark: null, signingOut: leaving, waited: false, open: false, usingCopy: false });
}

/** Compares this page with what the other tabs did, which it can have missed: hidden, or in the back/forward cache. */
function followDevice(): void {
  const mark = deviceMark();
  if (facts.mark !== null && mark !== facts.mark) return startOver();
  if (mark !== facts.mark) publish({ mark, hasCopy: undefined });
  const leaving = signingOut();
  if (leaving === facts.signingOut) return;
  if (leaving !== null) publish({ signingOut: leaving, waited: false });
  void askSession();
}

function askWhileUnanswered(): void {
  const state = authClient().getState();
  if (asking !== null || facts.signingOut !== null || state.status === "error" || isPaused(state)) void askSession();
}

function comeBack(): void {
  if (document.visibilityState !== "visible") return;
  followDevice();
  askWhileUnanswered();
}

if (typeof document !== "undefined") document.addEventListener("visibilitychange", comeBack);

if (typeof window !== "undefined") {
  window.addEventListener("online", askWhileUnanswered);
  window.addEventListener("pageshow", comeBack);
  window.addEventListener("storage", followDevice);
}

let returnPath: string | null = null;

function returnRoute(): Route | null {
  const route = returnPath === null ? null : matchRoute(returnPath);
  return route !== null && route.name !== "login" ? route : null;
}

export function rememberReturnPath(pathname: string): void {
  const route = matchRoute(pathname);
  if (route !== null && route.name !== "login") returnPath = pathname;
}

export function afterSignIn(): Route {
  return returnRoute() ?? LIBRARY;
}

export function forgetReturnPath(): void {
  returnPath = null;
}

export function wardReturnTo(): string {
  const route = returnRoute();
  return route === null ? appBase() : pathFor(route);
}
