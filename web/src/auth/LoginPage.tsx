import { useEffect, useSyncExternalStore } from "react";
import {
  useLogin,
  useSession,
  useSignInForm,
  useWardSignIn,
  type AuthError,
} from "../../vendor/ward/ward-auth-react.js";
import { Button } from "../components/Button";
import { useIsDesktop } from "../layout/viewport";
import { ADD_BOOK, navigate } from "../router";
import { AuthField } from "./Field";
import { AlertIcon } from "./icons";
import { loginMessage, sessionReasonMessage, wardSignInMessage } from "./messages";
import { deviceFacts, onDeviceFacts, openTheCopy, wardReturnTo } from "./session";

export interface LoginViewProps {
  wardEnabled: boolean;
  reason?: string;
  pending?: boolean;
  error?: AuthError | null;
  wardPending?: boolean;
  wardError?: AuthError | null;
  autoFocus?: boolean;
  onLogin?: (username: string, password: string) => Promise<boolean>;
  onWard?: () => void;
  onDismissWard?: () => void;
  /** Given when the device has the copy of somebody whose session the server can't check now, and no sign-out waits. */
  onUseCopy?: () => void;
}

export function LoginView({
  wardEnabled,
  reason,
  pending = false,
  error = null,
  wardPending = false,
  wardError = null,
  autoFocus = false,
  onLogin,
  onWard,
  onDismissWard,
  onUseCopy,
}: LoginViewProps) {
  const { username, password, setUsername, setPassword, missing, usernameRef, passwordRef, submit } = useSignInForm({
    pending,
    ...(onLogin ? { login: onLogin } : {}),
  });
  const notice = sessionReasonMessage(reason);

  return (
    <main
      className="grid min-h-[100dvh] [place-items:start_center] bg-ground pt-[max(14vh,64px)] pr-gutter-phone pb-12 pl-gutter-phone max-md:pt-[calc(env(safe-area-inset-top)_+_max(7vh,80px))] max-md:leading-phone"
      aria-busy={pending || wardPending || undefined}
    >
      <div className="flex w-full max-w-95 flex-col gap-6">
        <header className="flex flex-col gap-1.5 px-1">
          <h1 className="font-book text-title leading-title font-semibold tracking-title text-ink max-md:text-title-phone">
            Shelfmark
          </h1>
          <p className="text-body leading-tight text-muted">Sign in to your library.</p>
        </header>

        {notice !== null && (
          <p className="rounded-control bg-accent-tint-soft px-3.5 py-3 text-meta leading-tight text-ink" role="status">
            {notice}
          </p>
        )}

        <div className="flex flex-col gap-4.5 rounded-container bg-surface p-6 max-md:px-4 max-md:py-5">
          <form className="flex flex-col gap-4" onSubmit={submit} noValidate aria-label="Sign in">
            <AuthField
              ref={usernameRef}
              label="Username"
              name="username"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="next"
              autoFocus={autoFocus}
              value={username}
              error={missing === "username" ? "Enter your username." : undefined}
              onChange={(event) => {
                setUsername(event.target.value);
              }}
            />
            <AuthField
              ref={passwordRef}
              label="Password"
              name="password"
              type="password"
              autoComplete="current-password"
              enterKeyHint="go"
              value={password}
              error={missing === "password" ? "Enter your password." : undefined}
              onChange={(event) => {
                setPassword(event.target.value);
              }}
            />
            {error !== null && (
              <p
                className="flex items-start gap-2 rounded-control bg-field px-3 py-2.5 text-meta leading-tight font-semibold text-ink [&_svg]:-mt-0.25 [&_svg]:flex-none"
                role="alert"
              >
                <AlertIcon />
                <span className="min-w-0 flex-1">{loginMessage(error)}</span>
              </p>
            )}
            <Button type="submit" variant="primary" size="large" block className="mt-1" disabled={pending}>
              {pending ? "Signing in…" : "Sign in"}
            </Button>
          </form>

          {wardEnabled && (
            <div className="flex flex-col gap-3">
              <p
                className="flex items-center gap-3 text-small leading-none text-muted before:h-px before:flex-1 before:bg-divider before:content-[''] after:h-px after:flex-1 after:bg-divider after:content-['']"
                aria-hidden="true"
              >
                or
              </p>
              <Button variant="secondary" pill size="large" block disabled={wardPending} onClick={onWard}>
                {wardPending ? "Opening Ward…" : "Sign in with Ward"}
              </Button>
              {wardError !== null && (
                <p
                  className="flex items-start gap-2 rounded-control bg-field px-3 py-2.5 text-meta leading-tight font-semibold text-ink [&_svg]:-mt-0.25 [&_svg]:flex-none"
                  role="alert"
                >
                  <AlertIcon />
                  <span className="min-w-0 flex-1">{wardSignInMessage(wardError)}</span>
                  <Button
                    variant="quiet"
                    size="compact"
                    className="-mt-0.5 -mr-1 -mb-0.5 min-h-0 flex-none text-meta font-semibold"
                    onClick={onDismissWard}
                  >
                    Dismiss
                  </Button>
                </p>
              )}
            </div>
          )}
        </div>

        {onUseCopy !== undefined && (
          <div className="flex flex-col gap-3 px-1">
            <p className="text-meta leading-tight text-muted">
              This device has a copy of your library, so it can say whether you have a book.
            </p>
            <Button variant="secondary" pill size="large" block onClick={onUseCopy}>
              Check a book without signing in
            </Button>
          </div>
        )}
      </div>
    </main>
  );
}

function checkABook(): void {
  openTheCopy();
  navigate(ADD_BOOK, { replace: true });
}

export function LoginPage() {
  const session = useSession();
  const { login, pending, error } = useLogin();
  const ward = useWardSignIn();
  const desktop = useIsDesktop();
  const { mark, signingOut, hasCopy } = useSyncExternalStore(onDeviceFacts, deviceFacts);

  useEffect(() => {
    document.title = "Sign in · Shelfmark";
  }, []);

  const signedOut = session.status === "signed_out" ? session : null;
  return (
    <LoginView
      wardEnabled={signedOut?.ward.enabled ?? false}
      {...(signedOut?.reason !== undefined ? { reason: signedOut.reason } : {})}
      pending={pending}
      error={error}
      wardPending={ward.pending}
      wardError={ward.error}
      autoFocus={desktop}
      onLogin={async (username, password) => {
        const signedIn = await login(username, password);
        if (signedIn) ward.reset();
        return signedIn;
      }}
      onWard={() => void ward.signIn({ returnTo: wardReturnTo() })}
      onDismissWard={ward.reset}
      {...(mark !== null && signingOut === null && hasCopy ? { onUseCopy: checkABook } : {})}
    />
  );
}
