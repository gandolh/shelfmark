import type { Book } from "@shelfmark/shared";
import { matchShelf, normalizeShelf } from "../add/shelves";
import type { Choice } from "./bulk";

export interface ShelfOption {
  shelf: string;
  label: string;
  count: number | null;
}

export function shelfOptions(shelves: readonly Choice[], typed: string): ShelfOption[] {
  const needle = typed.trim().toLocaleLowerCase();
  const options: ShelfOption[] = shelves
    .filter((shelf) => shelf.name.toLocaleLowerCase().includes(needle))
    .map((shelf) => ({ shelf: shelf.name, label: shelf.name, count: shelf.count }));
  const name = normalizeShelf(typed);
  if (name === null) return options;
  const target = matchShelf(
    name,
    shelves.map((shelf) => shelf.name),
  );
  if (!options.some((option) => option.shelf === target)) {
    options.push({ shelf: target, label: `Move to “${target}”`, count: null });
  }
  return options;
}

export interface ShelfMove {
  targets: Book[];
  owned: number;
  wishlist: number;
}

export function shelfMove(book: Book, ticked: boolean, selected: readonly Book[]): ShelfMove {
  const targets = ticked ? [...selected] : [book];
  const owned = targets.filter((target) => target.collection === "owned").length;
  return { targets, owned, wishlist: targets.length - owned };
}

export function moveTitle(book: Book, move: ShelfMove): string {
  return move.targets.length === 1
    ? `Move “${book.title}” to…`
    : `Move ${move.targets.length.toLocaleString("en-GB")} selected books to…`;
}
