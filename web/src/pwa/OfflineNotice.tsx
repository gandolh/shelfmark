import { useEffect, useSyncExternalStore } from "react";
import { lookupIsbn } from "../add/api";
import { startScanQueue } from "../offline/queueStore";

function subscribe(notify: () => void): () => void {
  window.addEventListener("online", notify);
  window.addEventListener("offline", notify);
  return () => {
    window.removeEventListener("online", notify);
    window.removeEventListener("offline", notify);
  };
}

export function OfflineNotice() {
  useEffect(() => startScanQueue(lookupIsbn), []);
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
  if (online) return null;
  return (
    <p
      className="fixed top-[calc(env(safe-area-inset-top)_+_8px)] right-0 left-0 z-float mx-auto w-fit max-w-[calc(100%_-_2_*_var(--spacing-gutter-phone))] rounded-pill border border-hairline bg-surface px-3.5 py-1.5 text-center text-meta leading-tight text-ink-2 md:top-[calc(var(--spacing-topbar)+8px)]"
      role="status"
    >
      You&rsquo;re offline. Your library will be back when you are.
    </p>
  );
}
