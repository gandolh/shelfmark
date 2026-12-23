import { useSyncExternalStore } from "react";
import { useSession } from "../../vendor/ward/ward-auth-react.js";
import { screenFor } from "../auth/AuthGate";
import { deviceFacts, onDeviceFacts } from "../auth/session";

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
  if (online) return null;
  // Only an open app fetches the library again by itself; the sign-in page and the closed screens don't.
  const inApp = screenFor(status, facts) === "app";
  return (
    <p
      className="pointer-events-none mx-auto mt-[calc(env(safe-area-inset-top)_+_8px)] w-fit max-w-[calc(100%_-_2_*_var(--spacing-gutter-phone))] rounded-pill border border-hairline bg-surface px-3.5 py-1.5 text-center text-meta leading-tight text-ink-2 md:fixed md:inset-x-0 md:top-[calc(var(--spacing-topbar)+8px)] md:z-float md:mt-0"
      role="status"
      data-offline-notice
    >
      You&rsquo;re offline.{inApp && " Your library will be back when you are."}
    </p>
  );
}
