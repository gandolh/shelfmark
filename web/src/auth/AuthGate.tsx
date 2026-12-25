import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { useSession, type SessionState } from "../../vendor/ward/ward-auth-react.js";
import { lookupIsbn } from "../add/api";
import { Button } from "../components/Button";
import { startScanQueue, stopScanQueue } from "../offline/queueStore";
import { LOGIN, navigate, useMatchedRoute } from "../router";
import { LoginPage } from "./LoginPage";
import {
  afterSignIn,
  askSession,
  deviceFacts,
  forgetReturnPath,
  onDeviceFacts,
  rememberReturnPath,
  type DeviceFacts,
} from "./session";

export type Screen = "loading" | "unreachable" | "login" | "app";

/** A device's own library copy opens the app only for somebody who didn't sign out on it, so it takes the mark too. */
export function screenFor(status: SessionState["status"], facts: DeviceFacts): Screen {
  const { waited, mark, signingOut, keptForWard, hasCopy, open, usingCopy } = facts;
  if (signingOut !== null && status === "signed_out" && keptForWard) return "login";
  // Whatever the session says: it is still the one that somebody wanted to end.
  if (signingOut !== null) return status === "error" || waited ? "unreachable" : "loading";
  if (status === "signed_in") return "app";
  if (status === "signed_out") return usingCopy && mark !== null && hasCopy ? "app" : "login";
  const closed = status === "error" ? "unreachable" : "loading";
  if (mark === null || (status === "loading" && !waited)) return closed;
  if (open || hasCopy) return "app";
  return hasCopy === undefined ? "loading" : closed;
}

export function AuthGate({ children }: { children: ReactNode }) {
  const { status } = useSession();
  const facts = useSyncExternalStore(onDeviceFacts, deviceFacts);
  const signingOut = facts.signingOut !== null;
  switch (screenFor(status, facts)) {
    case "loading":
      return <GateScreen state="loading" signingOut={signingOut} />;
    case "unreachable":
      return <GateScreen state="unreachable" signingOut={signingOut} onRetry={() => void askSession()} />;
    case "login":
      return <SignedOut />;
    case "app":
      return <OpenApp status={status}>{children}</OpenApp>;
  }
}

function SignedOut() {
  const atLogin = useMatchedRoute()?.name === "login";
  useEffect(() => {
    if (atLogin) return;
    rememberReturnPath(window.location.pathname);
    navigate(LOGIN, { replace: true });
  }, [atLogin]);
  return <LoginPage />;
}

function OpenApp({ status, children }: { status: SessionState["status"]; children: ReactNode }) {
  const signedIn = status === "signed_in";
  const atLogin = useMatchedRoute()?.name === "login";
  // On the copy, while the server can't check the session: somebody can still want to sign in with a password.
  const signsIn = atLogin && status === "signed_out";
  useEffect(() => {
    if (!atLogin) forgetReturnPath();
    else if (!signsIn) navigate(afterSignIn(), { replace: true });
  }, [atLogin, signsIn]);
  // Looked up only for somebody signed in: signed out, every waiting scan would be refused.
  useEffect(() => {
    if (!signedIn) return;
    startScanQueue(lookupIsbn);
    return stopScanQueue;
  }, [signedIn]);
  if (signsIn) return <LoginPage />;
  return atLogin ? null : children;
}

export interface GateScreenProps {
  state: "loading" | "unreachable";
  signingOut?: boolean;
  onRetry?: () => void;
}

export function GateScreen({ state, signingOut = false, onRetry }: GateScreenProps) {
  return (
    <main
      className="grid min-h-[100dvh] [place-items:start_center] bg-ground pt-[max(14vh,64px)] pr-gutter-phone pb-12 pl-gutter-phone max-md:pt-[calc(env(safe-area-inset-top)_+_max(7vh,80px))] max-md:leading-phone"
      aria-busy={state === "loading" || undefined}
    >
      <div className="flex w-full max-w-95 flex-col gap-6">
        <header className="flex flex-col gap-1.5 px-1">
          <h1 className="font-book text-title leading-title font-semibold tracking-title text-ink max-md:text-title-phone">
            Shelfmark
          </h1>
          {state === "loading" ? (
            <p className="text-meta text-muted motion-safe:animate-fade-in motion-safe:[animation-delay:400ms] motion-safe:[animation-fill-mode:both]">
              {signingOut ? "Signing out…" : "Loading…"}
            </p>
          ) : (
            <p className="text-body leading-tight text-muted" role="alert">
              Shelfmark can't be reached. Check your connection, then try again.
              {signingOut && " Your sign-out will be finished when Shelfmark can be reached again."}
            </p>
          )}
        </header>
        {state === "unreachable" && (
          <div className="flex">
            <Button variant="secondary" pill onClick={onRetry}>
              Try again
            </Button>
          </div>
        )}
      </div>
    </main>
  );
}
