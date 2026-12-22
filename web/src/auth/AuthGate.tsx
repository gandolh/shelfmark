import { useEffect, type ReactNode } from "react";
import { useSession } from "../../vendor/ward/ward-auth-react.js";
import { lookupIsbn } from "../add/api";
import { Button } from "../components/Button";
import { startScanQueue, stopScanQueue } from "../offline/queueStore";
import { LOGIN, navigate, useMatchedRoute } from "../router";
import { LoginPage } from "./LoginPage";
import { afterSignIn, forgetReturnPath, rememberReturnPath } from "./session";

export function AuthGate({ children }: { children: ReactNode }) {
  const session = useSession();
  switch (session.status) {
    case "loading":
      return <GateScreen state="loading" />;
    case "error":
      return <GateScreen state="unreachable" onRetry={() => void session.refresh()} />;
    case "signed_out":
      return <SignedOut />;
    case "signed_in":
      return <SignedIn>{children}</SignedIn>;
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

function SignedIn({ children }: { children: ReactNode }) {
  const atLogin = useMatchedRoute()?.name === "login";
  useEffect(() => {
    if (atLogin) navigate(afterSignIn(), { replace: true });
    else forgetReturnPath();
  }, [atLogin]);
  // Looked up only for somebody signed in: signed out, every waiting scan would be refused.
  useEffect(() => {
    startScanQueue(lookupIsbn);
    return stopScanQueue;
  }, []);
  return atLogin ? null : children;
}

export interface GateScreenProps {
  state: "loading" | "unreachable";
  onRetry?: () => void;
}

export function GateScreen({ state, onRetry }: GateScreenProps) {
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
              Loading…
            </p>
          ) : (
            <p className="text-body leading-tight text-muted" role="alert">
              Shelfmark can't be reached. Check your connection, then try again.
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
