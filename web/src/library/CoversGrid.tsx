import { cn } from "../lib/cn";
import type { Book } from "@shelfmark/shared";
import { useWindowVirtualizer } from "@tanstack/react-virtual";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from "react";
import { authorLine } from "../components/cover";
import { CoverImage } from "../components/CoverImage";
import { CheckIcon } from "../components/icons";
import { Link } from "../components/Link";
import { bookRoute } from "../router";
import { TAB_BAR_HEIGHT } from "../layout/viewport";
import type { Layout } from "./prefs";
import { rememberScroll } from "./scroll";
import { isSelected, type Selection } from "./selection";

const LONG_PRESS_MS = 500;
const LONG_PRESS_SLOP = 10;

const PHONE_COLUMNS = 3;
const DESKTOP_MIN_WIDTH = 132;
const DESKTOP_GAP = 24;
const PHONE_GAP = 14;
const ROW_GAP = { desktop: 28, phone: 18 };
const CAPTION = { desktop: 8 + 2 * 17.5 + 2 + 18, phone: 8 + 2 * 16.25 + 2 + 16.8 };

export interface CoversGridProps {
  rows: readonly Book[];
  pageStart: number;
  total: number;
  layout: Layout;
  selecting: boolean;
  selection: Selection;
  onPress: (book: Book) => void;
  onToggle: (book: Book) => void;
  onRange: (book: Book) => void;
}

const COVER = [
  "relative flex w-full min-w-0 flex-col rounded-cover text-start text-ink no-underline select-none [-webkit-touch-callout:none] hover:text-ink focus-visible:outline-offset-4",
  "[&>:first-child]:mb-2 [&>:first-child]:transition-[transform] [&>:first-child]:duration-(--duration) [&>:first-child]:ease-out",
  "hover:[&>:first-child]:[transform:translateY(-3px)]",
  "data-selected:[&>:first-child]:outline-3 data-selected:[&>:first-child]:outline-offset-2 data-selected:[&>:first-child]:outline-accent",
].join(" ");

export function CoversGrid({
  rows,
  pageStart,
  total,
  layout,
  selecting,
  selection,
  onPress,
  onToggle,
  onRange,
}: CoversGridProps) {
  const desktop = layout === "desktop";
  const grid = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ width: 0, margin: 0 });

  useLayoutEffect(() => {
    const element = grid.current;
    if (!element) return;
    const measure = () => {
      const width = element.clientWidth;
      const margin = Math.round(element.getBoundingClientRect().top + window.scrollY);
      setBox((old) => (old.width === width && old.margin === margin ? old : { width, margin }));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    // The whole body: the offline notice moves the rows too, and it is outside the page's own frame.
    observer.observe(document.body);
    return () => observer.disconnect();
  }, []);

  const gap = desktop ? DESKTOP_GAP : PHONE_GAP;
  const columns = desktop ? Math.max(3, Math.floor((box.width + gap) / (DESKTOP_MIN_WIDTH + gap))) : PHONE_COLUMNS;
  const coverWidth = box.width > 0 ? (box.width - gap * (columns - 1)) / columns : 110;
  const rowHeight = coverWidth * 1.5 + CAPTION[layout] + ROW_GAP[layout];
  const rowCount = Math.ceil(rows.length / columns);

  const virtualizer = useWindowVirtualizer({
    count: rowCount,
    estimateSize: () => rowHeight,
    overscan: 3,
    scrollMargin: box.margin,
    scrollPaddingEnd: desktop ? 0 : TAB_BAR_HEIGHT,
    initialOffset: () => window.scrollY,
  });

  useLayoutEffect(() => {
    virtualizer.measure();
  }, [virtualizer, rowHeight, columns]);

  const [active, setActive] = useState(0);
  const pendingFocus = useRef<{ index: number; rows: readonly Book[] } | null>(null);
  const items = virtualizer.getVirtualItems();
  const firstShown = (items[0]?.index ?? 0) * columns;
  const lastShown = ((items.at(-1)?.index ?? 0) + 1) * columns - 1;
  const tabbable = active >= firstShown && active <= lastShown && active < rows.length ? active : firstShown;

  useLayoutEffect(() => {
    const pending = pendingFocus.current;
    if (pending === null) return;
    if (pending.rows !== rows) {
      pendingFocus.current = null;
      return;
    }
    const { index } = pending;
    const link = grid.current?.querySelector<HTMLElement>(`[data-book-index="${index}"]`);
    if (link) {
      pendingFocus.current = null;
      link.focus({ preventScroll: true });
    }
  });

  const onKeyDown = (event: KeyboardEvent<HTMLElement>, index: number) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const page = Math.max(1, Math.floor(window.innerHeight / rowHeight)) * columns;
    const steps: Record<string, number> = {
      ArrowRight: index + 1,
      ArrowLeft: index - 1,
      ArrowDown: index + columns,
      ArrowUp: index - columns,
      PageDown: index + page,
      PageUp: index - page,
      Home: 0,
      End: rows.length - 1,
    };
    const target = steps[event.key];
    if (target === undefined) return;
    event.preventDefault();
    const next = Math.max(0, Math.min(rows.length - 1, target));
    if (next === index) return;
    setActive(next);
    pendingFocus.current = { index: next, rows };
    virtualizer.scrollToIndex(Math.floor(next / columns), { align: "auto" });
  };

  const press = useRef<{ timer: ReturnType<typeof setTimeout>; x: number; y: number } | null>(null);
  const pressed = useRef(false);
  const lastPointer = useRef<string>("mouse");

  const cancelPress = () => {
    if (press.current) clearTimeout(press.current.timer);
    press.current = null;
  };
  useEffect(() => cancelPress, []);

  const selectNow = (book: Book) => {
    cancelPress();
    pressed.current = true;
    onPress(book);
  };

  const onPointerDown = (event: PointerEvent<HTMLElement>, book: Book) => {
    lastPointer.current = event.pointerType;
    pressed.current = false;
    cancelPress();
    if (event.button !== 0 || (event.pointerType === "mouse" && desktop)) return;
    press.current = { timer: setTimeout(() => selectNow(book), LONG_PRESS_MS), x: event.clientX, y: event.clientY };
  };

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const start = press.current;
    if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > LONG_PRESS_SLOP) cancelPress();
  };

  const onClick = (event: MouseEvent<HTMLElement>, book: Book) => {
    if (pressed.current) {
      pressed.current = false;
      event.preventDefault();
      return;
    }
    if (selecting) {
      event.preventDefault();
      if (event.shiftKey && desktop) onRange(book);
      else onToggle(book);
      return;
    }
    rememberScroll();
  };

  // A long touch on a link opens the browser's link menu (Android); the press is ours.
  const onContextMenu = (event: MouseEvent<HTMLElement>, book: Book) => {
    if (lastPointer.current === "mouse") return;
    event.preventDefault();
    if (press.current) selectNow(book);
  };

  return (
    <div ref={grid} className="relative" role="list" aria-label="Books" style={{ height: virtualizer.getTotalSize() }}>
      {items.map((item) => {
        const start = item.index * columns;
        const slice = rows.slice(start, start + columns);
        return (
          <div
            key={item.key}
            role="none"
            data-index={item.index}
            ref={virtualizer.measureElement}
            className="absolute top-0 left-0 grid w-full items-start"
            style={{
              transform: `translateY(${item.start - virtualizer.options.scrollMargin}px)`,
              gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
              columnGap: gap,
              paddingBottom: ROW_GAP[layout],
            }}
          >
            {slice.map((book, offset) => {
              const index = start + offset;
              const author = authorLine(book.authors);
              const selected = isSelected(selection, book);
              const shared = {
                className: cn(COVER, selecting && "cursor-pointer"),
                "data-book-index": index,
                "data-selected": selected ? "" : undefined,
                tabIndex: index === tabbable ? 0 : -1,
                onFocus: () => setActive(index),
                onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
                  pressed.current = false;
                  onKeyDown(event, index);
                },
                onPointerDown: (event: PointerEvent<HTMLElement>) => onPointerDown(event, book),
                onPointerMove,
                onPointerUp: cancelPress,
                onPointerCancel: cancelPress,
                onPointerLeave: cancelPress,
                onContextMenu: (event: MouseEvent<HTMLElement>) => onContextMenu(event, book),
                onClick: (event: MouseEvent<HTMLElement>) => onClick(event, book),
              };
              const content = (
                <>
                  <CoverImage book={book} sizes={`${Math.round(coverWidth)}px`} />
                  {selecting && (
                    <span
                      className={cn(
                        "absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-pill text-on-accent",
                        selected ? "bg-accent" : "bg-surface/88 shadow-[inset_0_0_0_1.5px_var(--color-ink-2)]",
                      )}
                      aria-hidden="true"
                    >
                      {selected && <CheckIcon size={16} />}
                    </span>
                  )}
                  <span
                    className={cn(
                      "line-clamp-2 overflow-hidden font-book text-small leading-row-title font-semibold wrap-anywhere",
                      layout === "desktop" && "text-meta",
                    )}
                  >
                    {book.title}
                  </span>
                  {author && (
                    <span
                      className={cn(
                        "mt-0.5 overflow-hidden text-label leading-phone text-ellipsis whitespace-nowrap text-ink-2",
                        layout === "desktop" && "text-small",
                      )}
                    >
                      {author}
                    </span>
                  )}
                </>
              );
              return (
                <div key={book.id} role="listitem" aria-posinset={pageStart + index + 1} aria-setsize={total}>
                  {selecting ? (
                    <button type="button" aria-pressed={selected} {...shared}>
                      {content}
                    </button>
                  ) : (
                    <Link to={bookRoute(book.id)} {...shared}>
                      {content}
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
