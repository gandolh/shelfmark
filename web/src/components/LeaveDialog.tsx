import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { useIsDesktop } from "../layout/viewport";
import { askBeforeLeaving, leaveBy, LIBRARY, navigate } from "../router";
import { Button } from "./Button";
import { useCloseRequest } from "./ui/close-request";
import { Dialog, DialogActions } from "./ui/Dialog";

export interface LeaveGuardProps {
  /** The form holds something that is dropped when the page is left. */
  changed: boolean;
  /** A save is on its way: Android's Back waits for its answer, and a link leaves without a question. */
  saving: boolean;
  text: string;
}

/** Nothing to go back to, in the app or on another site: only the app's pages are entries, and the length counts all. */
function firstOfItsTab(): boolean {
  const { navigation } = window as { navigation?: Navigation };
  return navigation?.canGoBack === false && navigation.entries().length === window.history.length;
}

function goBackOrToLibrary(): void {
  if (firstOfItsTab()) {
    navigate(LIBRARY, { replace: true });
    window.scrollTo(0, 0);
  } else {
    window.history.back();
  }
}

/**
 * A form with typed text asks before a link, the browser's Back or Forward, or Android's Back leaves it. Put it anywhere
 * inside the form's page.
 */
export function LeaveGuard({ changed, saving, text }: LeaveGuardProps) {
  const [asked, setAsked] = useState<"no" | "leaving" | { leave: () => void }>("no");
  const desktop = useIsDesktop();
  const asks = changed && !saving;
  useEffect(() => {
    if (!asks) return;
    // Anything pressed while the question is open changes nothing about it.
    return askBeforeLeaving((leave) => setAsked((current) => (typeof current === "string" ? { leave } : current)));
  }, [asks]);
  // Off once the answer is to leave, so the next Back leaves the app.
  useCloseRequest((changed || saving) && asked === "no", () => {
    if (saving) return false;
    leaveBy(goBackOrToLibrary);
  });
  if (typeof asked === "string") return null;

  const keep = () => setAsked("no");
  const leave = () => {
    // At once: while the next page still loads, React would keep this one as it is, with the question on it.
    flushSync(() => setAsked("leaving"));
    asked.leave();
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
