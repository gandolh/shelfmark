import { useState } from "react";
import { useIsDesktop } from "../layout/viewport";
import { Button } from "./Button";
import { useCloseRequest } from "./ui/close-request";
import { Dialog, DialogActions } from "./ui/Dialog";

export interface LeaveGuardProps {
  /** The form holds something that a Back would drop. */
  changed: boolean;
  /** A save is on its way, so Back waits for its answer. */
  saving: boolean;
  text: string;
}

/** Android's Back on a form with typed text asks before it leaves. Put it anywhere inside the form's page. */
export function LeaveGuard({ changed, saving, text }: LeaveGuardProps) {
  const [asked, setAsked] = useState<"no" | "asking" | "leaving">("no");
  const desktop = useIsDesktop();
  useCloseRequest((changed || saving) && asked === "no", () => {
    if (saving) return false;
    setAsked("asking");
  });
  if (asked !== "asking") return null;

  const keep = () => setAsked("no");
  const leave = () => {
    // The guard stays off: with nowhere to go back to, the next Back leaves the app.
    setAsked("leaving");
    window.history.back();
  };
  return (
    <Dialog title="Leave without saving?" onClose={keep}>
      <p className="text-center text-body text-ink-2 md:text-left">{text}</p>
      <DialogActions desktop={desktop} cancel="Leave without saving" onCancel={leave}>
        <Button variant="primary" size={desktop ? "regular" : "large"} block={!desktop} onClick={keep} data-autofocus>
          Keep editing
        </Button>
      </DialogActions>
    </Dialog>
  );
}
