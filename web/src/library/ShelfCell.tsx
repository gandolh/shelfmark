import type { Book } from "@shelfmark/shared";
import { useMemo, useState } from "react";
import { cn } from "../lib/cn";
import type { Choice } from "./bulk";
import { ChevronDownIcon } from "./icons";
import { moveTitle, shelfMove, shelfOptions } from "./shelfMove";
import { ShelfCombobox } from "./ui/ShelfCombobox";

export interface ShelfCellProps {
  book: Book;
  text: string;
  ticked: boolean;
  selected: readonly Book[];
  shelves: readonly Choice[];
  tabIndex: number;
  onFocus: () => void;
  onMove: (book: Book, shelf: string) => void;
}

const REVEAL =
  "opacity-0 transition-[opacity] duration-(--duration-fast) ease-out group-hover/row:opacity-100 group-focus-within/row:opacity-100 group-has-[[data-popup-open]]/row:opacity-100";

export function ShelfCell({ book, text, ticked, selected, shelves, tabIndex, onFocus, onMove }: ShelfCellProps) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const move = shelfMove(book, ticked, selected);
  const options = useMemo(() => shelfOptions(shelves, typed), [shelves, typed]);
  const note =
    move.wishlist === 0
      ? null
      : `${move.wishlist === 1 ? "1 wishlist book stays" : `${move.wishlist} wishlist books stay`}: only owned books sit on shelves.`;

  return (
    <ShelfCombobox
      options={options}
      title={moveTitle(book, move)}
      note={note}
      typed={typed}
      onTyped={setTyped}
      open={open}
      onOpen={(next) => {
        setOpen(next);
        if (!next) setTyped("");
      }}
      onPick={(option) => onMove(book, option.shelf)}
      triggerLabel={text === "" ? `Put “${book.title}” on a shelf` : `Move “${book.title}” from ${text}`}
      tabIndex={tabIndex}
      onFocus={onFocus}
    >
      <span className={cn("min-w-0 overflow-hidden text-ellipsis whitespace-nowrap", text === "" && "text-muted")}>
        {text === "" ? <span className={REVEAL}>Add to a shelf</span> : text}
      </span>
      <ChevronDownIcon size={14} className={cn("flex-none text-ink-2", REVEAL)} />
    </ShelfCombobox>
  );
}
