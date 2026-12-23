import { cn } from "../../lib/cn";
import { buttonClass } from "../Button";
import { Menu as BaseMenu } from "@base-ui/react/menu";
import { useRef, useState, type ReactNode } from "react";
import { useCloseRequest } from "./close-request";

export interface MenuItem {
  label: string;
  detail?: string;
  onSelect: () => void;
  disabled?: boolean;
}

export interface MenuSection {
  label?: string;
  items: readonly MenuItem[];
}

export interface MenuProps {
  label: string;
  sections: readonly MenuSection[];
  trigger: ReactNode;
  triggerLabel?: string;
  triggerClassName?: string;
  align?: "start" | "end";
}

const GAP = 8;
const MARGIN = 8;

export function Menu({ label, sections, trigger, triggerLabel, triggerClassName, align = "start" }: MenuProps) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const chosen = useRef<MenuItem | null>(null);
  const [open, setOpen] = useState(false);
  useCloseRequest(open, () => setOpen(false));

  return (
    <BaseMenu.Root modal={false} open={open} onOpenChange={setOpen}>
      <BaseMenu.Trigger
        ref={triggerRef}
        className={triggerClassName ?? buttonClass({ variant: "secondary", size: "regular" })}
        aria-label={triggerLabel}
      >
        {typeof trigger === "string" ? (
          <span
            className="inline-flex flex-col items-center after:pointer-events-none after:invisible after:h-0 after:overflow-hidden after:font-semibold after:content-[attr(data-label)] after:select-none"
            data-label={trigger}
          >
            {trigger}
          </span>
        ) : (
          trigger
        )}
      </BaseMenu.Trigger>
      <BaseMenu.Portal>
        <BaseMenu.Positioner className="z-float" side="bottom" align={align} sideOffset={GAP} collisionPadding={MARGIN}>
          <BaseMenu.Popup
            className="flex max-w-[calc(100vw_-_16px)] min-w-56 flex-col rounded-container bg-surface p-2 text-ink shadow-float outline-none motion-safe:animate-panel-in"
            aria-label={label}
            finalFocus={() => {
              const item = chosen.current;
              if (!item) return true;
              chosen.current = null;
              triggerRef.current?.focus();
              item.onSelect();
              return false;
            }}
          >
            {sections.map((section, sectionIndex) => (
              <BaseMenu.Group key={section.label ?? sectionIndex} className="flex flex-col">
                {section.label ? (
                  <BaseMenu.GroupLabel
                    className={cn(
                      "pt-2 pr-3 pb-1 pl-3 text-label leading-label font-semibold text-muted",
                      sectionIndex > 0 && "pt-3",
                    )}
                  >
                    {section.label}
                  </BaseMenu.GroupLabel>
                ) : sectionIndex > 0 ? (
                  <BaseMenu.Separator className="mx-1 my-1.25 h-px bg-divider" />
                ) : null}
                {section.items.map((item) => (
                  <BaseMenu.Item
                    key={item.label}
                    className="flex min-h-control cursor-default items-center justify-between gap-5 rounded-control px-3 text-left text-meta text-ink select-none focus-visible:outline-offset-[-2px] data-disabled:bg-none data-disabled:text-muted data-highlighted:bg-accent-tint data-highlighted:text-on-accent-tint max-md:min-h-touch max-md:text-body"
                    disabled={item.disabled}
                    onClick={() => {
                      chosen.current = item;
                    }}
                  >
                    <span className="flex-none">{item.label}</span>
                    {item.detail && (
                      <span className="max-w-[20em] min-w-0 overflow-hidden text-small text-ellipsis whitespace-nowrap text-muted">
                        {item.detail}
                      </span>
                    )}
                  </BaseMenu.Item>
                ))}
              </BaseMenu.Group>
            ))}
          </BaseMenu.Popup>
        </BaseMenu.Positioner>
      </BaseMenu.Portal>
    </BaseMenu.Root>
  );
}
