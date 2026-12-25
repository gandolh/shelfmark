import { useSyncExternalStore } from "react";
import { useSession, type SessionState } from "../../vendor/ward/ward-auth-react.js";
import { screenFor, type Screen } from "../auth/AuthGate";
import { deviceFacts, onDeviceFacts, rememberReturnPath } from "../auth/session";
import { Button } from "../components/Button";
import { cn } from "../lib/cn";
import { LOGIN, navigate, useMatchedRoute } from "../router";

/** On a phone a row of its own above the page. On a computer it lies on the page, which gets the presses under it. */
const NOTICE =
  "pointer-events-none mx-auto mt-[calc(env(safe-area-inset-top)_+_8px)] w-fit max-w-[calc(100%_-_2_*_var(--spacing-gutter-phone))] rounded-pill border border-hairline bg-surface px-3.5 text-center text-meta leading-tight text-ink-2 md:fixed md:inset-x-0 md:top-[calc(var(--spacing-topbar)+8px)] md:z-float md:mt-0";

export interface NoticeFacts {
  status: SessionState["status"];
  screen: Screen;
  online: boolean;
  atLogin: boolean;
}

/** Without a network it is always the offline one, because signing in needs a network. */
export function noticeFor({ status, screen, online, atLogin }: NoticeFacts): "offline" | "not signed in" | null {
  if (!online) return "offline";
  // Signed out in an open app is the device's copy, and nothing else there leads to the sign-in page.
  return status === "signed_out" && screen === "app" && !atLogin ? "not signed in" : null;
}

function subscribe(notify: () => void): () => void {
  window.addEventListener("online", notify);
  window.addEventListener("offline", notify);
  return () => {
    window.removeEventListener("online", notify);
    window.removeEventListener("offline", notify);
  };
}

export function OfflineNotice() {
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
  const { status } = useSession();
  const facts = useSyncExternalStore(onDeviceFacts, deviceFacts);
  const atLogin = useMatchedRoute()?.name === "login";
  const screen = screenFor(status, facts);
  const notice = noticeFor({ status, screen, online, atLogin });
  if (notice === null) return null;
  if (notice === "not signed in") return <NotSignedIn />;
  return (
    <p className={cn(NOTICE, "py-1.5")} role="status" data-offline-notice>
      You&rsquo;re offline.
      {/* Only an open app fetches the library again by itself; the sign-in page and the closed screens don't. */}
      {screen === "app" && " Your library will be back when you are."}
    </p>
  );
}

function NotSignedIn() {
  const signIn = () => {
    rememberReturnPath(window.location.pathname);
    navigate(LOGIN);
  };
  return (
    <div className={cn(NOTICE, "flex items-center gap-1 pr-1.5 max-md:mb-2")} data-offline-notice>
      <p role="status">You&rsquo;re not signed in.</p>
      <Button variant="quiet" size="compact" className="pointer-events-auto" onClick={signIn}>
        Sign in
      </Button>
    </div>
  );
}
