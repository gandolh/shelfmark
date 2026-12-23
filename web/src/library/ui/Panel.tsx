import { buttonClass } from "../../components/Button";
import { Dialog } from "@base-ui/react/dialog";
import { Popover } from "@base-ui/react/popover";
import { createContext, useContext, useEffect, useMemo, useRef, type ReactNode, type RefObject } from "react";
import { BackIcon } from "../../components/icons";
import { useCloseRequest } from "../../components/ui/close-request";

export interface PanelProps {
  anchor: HTMLElement;
  fallback?: () => HTMLElement | null;
  desktop: boolean;
  align?: "start" | "end";
  onClose: () => void;
  children: ReactNode;
}

const GAP = 8;
const MARGIN = 8;

const PanelHost = createContext<"popover" | "dialog">("dialog");

function keptOpen(details: { reason: string; event: Event }): boolean {
  return details.reason === "escape-key" && details.event.defaultPrevented;
}

export function Panel({ anchor, fallback, desktop, align = "start", onClose, children }: PanelProps) {
  const popupRef = useRef<HTMLDivElement>(null);

  useCloseRequest(true, onClose);

  const lastPlace = useRef<DOMRect | null>(null);
  const placedBy = useMemo(
    () => ({
      contextElement: anchor,
      getBoundingClientRect: () => {
        if (anchor.isConnected || lastPlace.current === null) lastPlace.current = anchor.getBoundingClientRect();
        return lastPlace.current;
      },
    }),
    [anchor],
  );

  const onOpenChange = (open: boolean, details: { reason: string; event: Event }) => {
    if (!open && !keptOpen(details)) onClose();
  };
  const initialFocus = () => popupRef.current?.querySelector<HTMLElement>("[data-autofocus]") ?? true;
  const finalFocus = () => (anchor.isConnected ? anchor : fallback?.()) ?? true;
  const frame = <div className="flex min-h-0 flex-[1_1_auto] flex-col">{children}</div>;

  if (desktop) {
    return (
      <Popover.Root open modal onOpenChange={onOpenChange}>
        <Popover.Portal>
          <Popover.Positioner
            className="z-float"
            anchor={placedBy}
            side="bottom"
            align={align}
            sideOffset={GAP}
            collisionPadding={MARGIN}
            collisionAvoidance={{ side: "none" }}
          >
            <Popover.Popup
              ref={popupRef}
              className="flex max-h-(--available-height) w-81 max-w-[calc(100vw_-_16px)] flex-col overflow-hidden rounded-menu bg-surface text-ink shadow-float outline-none motion-safe:animate-panel-in"
              initialFocus={initialFocus}
              finalFocus={finalFocus}
            >
              <PanelHost.Provider value="popover">{frame}</PanelHost.Provider>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    );
  }
  return (
    <Dialog.Root open onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-float bg-scrim" />
        <Dialog.Popup
          ref={popupRef}
          className="fixed top-auto right-2 bottom-[max(8px,env(safe-area-inset-bottom))] left-2 z-float flex max-h-[min(86dvh,680px)] w-auto flex-col overflow-hidden rounded-sheet bg-surface text-ink shadow-float outline-none motion-safe:animate-sheet-in"
          initialFocus={initialFocus}
          finalFocus={finalFocus}
        >
          <PanelHost.Provider value="dialog">{frame}</PanelHost.Provider>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export interface PanelHeaderProps {
  title: string;
  back?: { label: string; onClick: () => void };
  onDone: () => void;
}

export function PanelHeader({ title, back, onDone }: PanelHeaderProps) {
  const host = useContext(PanelHost);
  const done = (
    <button
      type="button"
      className={buttonClass({ variant: "quiet", size: "compact" }, "font-semibold")}
      onClick={onDone}
    >
      Done
    </button>
  );
  return (
    <div className="grid min-h-11.5 flex-none grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 pt-1.5 pr-2 pb-0.5 pl-2">
      <div className="min-w-0 justify-self-start">
        {back && (
          <button
            type="button"
            className="inline-flex min-h-control items-center gap-0.5 rounded-control pr-2 text-body text-accent hover:text-accent-press max-md:min-h-touch"
            data-panel-back
            onClick={back.onClick}
          >
            <BackIcon size={18} />
            {back.label}
          </button>
        )}
      </div>
      {host === "popover" ? (
        <Popover.Title className="overflow-hidden text-center text-body font-semibold text-ellipsis whitespace-nowrap">
          {title}
        </Popover.Title>
      ) : (
        <Dialog.Title className="overflow-hidden text-center text-body font-semibold text-ellipsis whitespace-nowrap">
          {title}
        </Dialog.Title>
      )}
      <div className="justify-self-end">{host === "popover" ? <Popover.Close render={done} /> : done}</div>
    </div>
  );
}

export function useFocusOnChange(key: unknown, container: RefObject<HTMLElement | null>): void {
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const root = container.current;
    const target =
      root?.querySelector<HTMLElement>("[data-autofocus]") ??
      root?.querySelector<HTMLElement>("[data-panel-scroll] :is(button, input, select):not(:disabled)") ??
      root?.querySelector<HTMLElement>("button");
    target?.focus();
  }, [key, container]);
}
