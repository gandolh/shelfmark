import { useEffect, useRef } from "react";
import { dismiss, notify } from "../components/ui/Toast";
import { applyUpdate, registerServiceWorker, useUpdateWaiting } from "./register";

export function UpdatePrompt() {
  useEffect(registerServiceWorker, []);
  const waiting = useUpdateWaiting();
  const shown = useRef<string | null>(null);
  useEffect(() => {
    if (waiting && shown.current === null) {
      shown.current = notify({ title: "A new version is ready", action: { label: "Reload", onClick: applyUpdate } });
    } else if (!waiting && shown.current !== null) {
      dismiss(shown.current);
      shown.current = null;
    }
  }, [waiting]);
  return null;
}
