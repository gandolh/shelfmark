import { Combobox } from "@base-ui/react/combobox";
import type { ReactNode } from "react";
import type { ShelfOption } from "../shelfMove";

export interface ShelfComboboxProps {
  options: readonly ShelfOption[];
  title: string;
  note: string | null;
  typed: string;
  onTyped: (text: string) => void;
  open: boolean;
  onOpen: (open: boolean) => void;
  onPick: (option: ShelfOption) => void;
  triggerLabel: string;
  tabIndex: number;
  onFocus: () => void;
  children: ReactNode;
}

export function ShelfCombobox({
  options,
  title,
  note,
  typed,
  onTyped,
  open,
  onOpen,
  onPick,
  triggerLabel,
  tabIndex,
  onFocus,
  children,
}: ShelfComboboxProps) {
  return (
    <Combobox.Root
      items={options}
      filter={null}
      open={open}
      onOpenChange={onOpen}
      inputValue={typed}
      onInputValueChange={onTyped}
      value={null}
      onValueChange={(option: ShelfOption | null) => {
        if (option) onPick(option);
      }}
      itemToStringLabel={(option: ShelfOption) => option.label}
      isItemEqualToValue={(a: ShelfOption, b: ShelfOption) => a.shelf === b.shelf}
    >
      <Combobox.Trigger
        aria-label={triggerLabel}
        tabIndex={tabIndex}
        onFocus={onFocus}
        className="-mx-2 flex max-w-[calc(100%_+_16px)] min-w-0 cursor-pointer items-center gap-1 rounded-control px-2 py-1 text-left text-meta text-ink hover:bg-accent-tint-soft data-popup-open:bg-accent-tint-soft"
      >
        {children}
      </Combobox.Trigger>
      <Combobox.Portal>
        <Combobox.Positioner className="z-float" side="bottom" align="start" sideOffset={6} collisionPadding={8}>
          <Combobox.Popup
            aria-label={title}
            className="flex w-72 max-w-[calc(100vw_-_16px)] flex-col rounded-container bg-surface p-2 text-ink shadow-float outline-none motion-safe:animate-panel-in"
          >
            <p className="px-2 pt-1 pb-2 text-meta leading-meta font-semibold text-ink">{title}</p>
            {note && <p className="px-2 pb-2 text-small leading-meta text-ink-2">{note}</p>}
            <Combobox.Input
              placeholder="Find a shelf or name a new one"
              aria-label="Shelf"
              className="mb-1 h-control w-full rounded-control border border-divider bg-surface px-3 text-meta text-ink outline-none placeholder:text-muted focus-visible:outline-2 focus-visible:outline-focus-ring"
            />
            <Combobox.Empty className="px-3 py-2 text-meta text-ink-2 empty:hidden">
              No shelves yet. Type a name for the first.
            </Combobox.Empty>
            <Combobox.List className="max-h-64 overflow-y-auto">
              {(option: ShelfOption) => (
                <Combobox.Item
                  key={option.shelf}
                  value={option}
                  className="flex min-h-control cursor-default items-center justify-between gap-4 rounded-control px-3 text-left text-meta text-ink select-none data-highlighted:bg-accent-tint data-highlighted:text-on-accent-tint"
                >
                  <span className="min-w-0 overflow-hidden text-ellipsis whitespace-nowrap">{option.label}</span>
                  {option.count !== null && (
                    <span className="flex-none text-small text-muted tabular-nums">
                      <span className="sr-only">, </span>
                      {option.count}
                      <span className="sr-only"> {option.count === 1 ? "book" : "books"}</span>
                    </span>
                  )}
                </Combobox.Item>
              )}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}
