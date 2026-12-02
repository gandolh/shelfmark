import { buttonClass } from "../components/Button";
import type { Book } from "@shelfmark/shared";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { isApiError } from "../api";
import { bulkChangeBooks, refreshBooks, useBooks } from "../books/store";
import { Button, ButtonLink } from "../components/Button";
import { setSearchQuery } from "../layout/search";
import { Page } from "../layout/Page";
import { useIsDesktop } from "../layout/viewport";
import { ADD_BOOK } from "../router";
import { BookTable } from "./BookTable";
import { BulkBar, type BulkNotice } from "./BulkBar";
import { describeResult, shelfChoices } from "./bulk";
import type { ColumnId } from "./columns";
import { ColumnPicker } from "./ColumnPicker";
import { CoversGrid } from "./CoversGrid";
import { FilterChips } from "./FilterChips";
import { FilterPanel } from "./FilterPanel";
import { activeFilters } from "./filters";
import { LibraryMessage, LibrarySkeleton } from "./LibraryStates";
import { Pager } from "./Pager";
import { shelfMove } from "./shelfMove";
import { messageOf } from "./ViewDialog";
import { showsPager, type PageSize } from "./pagination";
import { Panel } from "./ui/Panel";
import type { Layout, ViewMode } from "./prefs";
import { useScrollMemory } from "./scroll";
import { describeSort, type Sorting } from "./sort";
import {
  isSelected,
  NO_SELECTION,
  pageTicks,
  reachedBooks,
  selectionLine,
  toggleAll,
  toggleBook,
  toggleRange,
  withBooks,
  type Selection,
  type SelectionLine,
  type SelectionScope,
} from "./selection";
import {
  clearFilters,
  clearSelection,
  getSelection,
  selectionFor,
  setPage,
  setSelection,
  updatePrefs,
  useLibraryPrefs,
  useLibrarySelection,
  type SelectionChoice,
} from "./state";
import { Toolbar } from "./Toolbar";
import { useLibraryView } from "./view";
import { ViewsMenu } from "./ViewsMenu";

type PanelState = {
  kind: "filter" | "columns";
  anchor: HTMLElement;
  align: "start" | "end";
  column?: ColumnId;
  stepped?: boolean;
};

function books(count: number): string {
  return count === 1 ? "1 book" : `${count.toLocaleString("en-GB")} books`;
}

const MOVE_STALE =
  "Nothing was moved: some of these books are no longer in your library. The list is up to date now, so try again.";

export function LibraryPage() {
  const desktop = useIsDesktop();
  const layout: Layout = desktop ? "desktop" : "phone";
  const { status, error, refresh, books: allBooks } = useBooks();
  const prefs = useLibraryPrefs(layout);
  const view = useLibraryView(layout);
  const [panel, setPanel] = useState<PanelState | null>(null);
  const filterButton = useRef<HTMLButtonElement>(null);
  const columnsButton = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const filterButtonNow = useCallback(() => filterButton.current, []);

  const ready = status === "ready";
  const hasBooks = ready && view.total > 0;
  useScrollMemory(ready);

  const choice = useLibrarySelection();
  const inForce = selectionFor(choice, view.pageBasis, view.page);
  useEffect(() => {
    if (ready && choice !== null && inForce === null) clearSelection();
  }, [ready, choice, inForce]);
  const ticked = inForce?.books ?? NO_SELECTION;
  const scope: SelectionScope = inForce?.scope ?? "page";
  const selected = useMemo(() => reachedBooks(ticked, scope, view), [ticked, scope, view]);
  const selecting = ready && selected.length > 0;
  const line = ready ? selectionLine(ticked, scope, view) : null;
  const [notice, setNotice] = useState<(BulkNotice & { selection: SelectionChoice | null }) | null>(null);
  const shownNotice = notice !== null && notice.selection === choice ? notice : null;
  if (selecting && panel) setPanel(null);
  const wasSelecting = useRef(selecting);
  useEffect(() => {
    if (
      wasSelecting.current &&
      !selecting &&
      (document.activeElement === null || document.activeElement === document.body)
    ) {
      filterButton.current?.focus();
    }
    wasSelecting.current = selecting;
  }, [selecting]);

  const collection = view.collection;
  const tablePrefs = prefs;

  const mode = prefs.view;
  const setMode = (next: ViewMode) => {
    setPanel(null);
    updatePrefs(layout, (p) => ({ ...p, view: next }));
  };
  const setSorting = (sorting: Sorting) => updatePrefs(layout, (p) => ({ ...p, sorting }));
  const toggle = (kind: "filter" | "columns", anchor: HTMLElement | null) => {
    if (!anchor) return;
    setPanel((open) => (open?.kind === kind || (!desktop && open !== null) ? null : { kind, anchor, align: "end" }));
  };
  const phoneColumns = !desktop && mode === "table";
  const step = (kind: "filter" | "columns") =>
    setPanel((open) => open && { ...open, kind, column: undefined, stepped: true });

  const toListTop = () => {
    const box = list.current;
    if (!box) return;
    const covered = desktop ? (document.querySelector<HTMLElement>("[data-topbar]")?.offsetHeight ?? 0) : 0;
    const target = Math.max(0, Math.round(box.getBoundingClientRect().top + window.scrollY - covered));
    if (window.scrollY > target) window.scrollTo(0, target);
  };
  const turnPage = (page: number) => {
    toListTop();
    setPage(page, view.pageBasis);
  };
  const setPageSize = (pageSize: PageSize) => {
    toListTop();
    updatePrefs(layout, (p) => ({ ...p, pageSize }));
  };

  const ticksNow = (): { books: Selection; scope: SelectionScope } => {
    const now = selectionFor(getSelection(), view.pageBasis, view.page);
    return { books: now?.books ?? NO_SELECTION, scope: now?.scope ?? "page" };
  };
  const tick = (next: Selection, nextScope: SelectionScope = "page") =>
    setSelection(next, view.pageBasis, view.page, nextScope);
  const anchor = useRef<number | null>(null);
  useEffect(() => {
    if (!selecting) anchor.current = null;
  }, [selecting]);
  const onToggle = (book: Book) => {
    anchor.current = book.id;
    tick(toggleBook(pageTicks(ticksNow().books, view.pageRows), book));
  };
  const onRange = (book: Book) => {
    const now = pageTicks(ticksNow().books, view.pageRows);
    if (anchor.current === null || !view.pageRows.some((row) => row.id === anchor.current)) anchor.current = book.id;
    tick(toggleRange(now, view.pageRows, anchor.current, book));
  };
  const shelves = useMemo(() => shelfChoices(allBooks), [allBooks]);
  const onMoveShelf = (book: Book, shelf: string) => {
    const move = shelfMove(book, isSelected(ticksNow().books, book), selected);
    const change = { kind: "shelf", shelf } as const;
    const said = (text: string) => setNotice({ text, visible: true, selection: getSelection() });
    bulkChangeBooks({ ids: move.targets.map((target) => target.id), change }).then(
      (result) => said(describeResult(change, result)),
      (error: unknown) => {
        if (isApiError(error, "validation")) {
          void refreshBooks();
          said(MOVE_STALE);
        } else {
          said(messageOf(error, "The books weren't moved. Try again."));
        }
      },
    );
  };
  const onPress = (book: Book) => {
    const now = ticksNow().books;
    if (!isSelected(now, book)) tick(withBooks(pageTicks(now, view.pageRows), [book], true));
  };
  const onToggleAll = () => {
    const now = ticksNow();
    if (now.scope === "all") clearSelection();
    else tick(toggleAll(pageTicks(now.books, view.pageRows), view.pageRows));
  };
  const selectPage = () => tick(withBooks(pageTicks(ticksNow().books, view.pageRows), view.pageRows, true));
  const selectEverything = () => tick(withBooks(NO_SELECTION, view.rows, true), "all");
  const shownLine = line !== null && (mode === "covers" || line.kind === "more" || scope === "all") ? line : null;

  const count = view.narrowed
    ? `${view.rows.length.toLocaleString("en-GB")} of ${books(view.total)}`
    : books(view.total);
  const caption = hasBooks ? `${count}, ${describeSort(view.sorting)}` : undefined;

  const toolbar = selecting ? (
    <BulkBar
      selected={selected}
      everyPage={scope === "all" && selected.length > view.pageRows.length}
      books={allBooks}
      desktop={desktop}
      onNotice={(next) => setNotice({ ...next, selection: getSelection() })}
    />
  ) : hasBooks ? (
    <Toolbar
      view={view}
      desktop={desktop}
      mode={mode}
      onModeChange={setMode}
      open={panel?.kind ?? null}
      onFilter={() => toggle("filter", filterButton.current)}
      onColumns={() => toggle("columns", columnsButton.current)}
      filterButton={filterButton}
      columnsButton={columnsButton}
    />
  ) : undefined;

  return (
    <Page
      title="Library"
      caption={caption}
      toolbar={toolbar}
      search={{ placeholder: hasBooks ? `Search ${books(view.total)}` : "Search" }}
      wide
      card
    >
      {ready && !desktop && view.counts.owned > 0 && (
        <div className="mb-2 flex items-baseline justify-between gap-3">
          <ViewsMenu layout={layout} mode={mode} align="end" />
        </div>
      )}
      <span className="sr-only" role="status">
        {shownNotice?.text ?? ""}
      </span>
      {shownNotice?.visible && (
        <p className="-mt-1 mb-3.5 text-meta leading-body text-ink-2" aria-hidden="true">
          {shownNotice.text}
        </p>
      )}
      {hasBooks && (
        <FilterChips
          filters={view.filters}
          filterButton={filterButton}
          onEdit={(column, chip) => setPanel({ kind: "filter", anchor: chip, align: "start", column })}
        />
      )}

      {status === "loading" ? (
        <LibrarySkeleton mode={mode} />
      ) : status === "error" ? (
        <LibraryMessage
          title="Your books didn't load"
          action={
            <Button size={desktop ? "regular" : "large"} pill onClick={() => void refresh()}>
              Try again
            </Button>
          }
        >
          {error?.message ?? "Something went wrong on the way."}
        </LibraryMessage>
      ) : view.total === 0 ? (
        <LibraryMessage
          title="No books yet"
          action={
            <ButtonLink to={ADD_BOOK} variant="primary" size={desktop ? "regular" : "large"}>
              Add a book
            </ButtonLink>
          }
        >
          Scan a barcode, type an ISBN, or write in what the cover says. Every book you add lands here, ready to sort,
          filter and search.
        </LibraryMessage>
      ) : view.rows.length === 0 ? (
        <NoMatch query={view.query} filtered={activeFilters(view.filters).length > 0} />
      ) : (
        <div ref={list}>
          {shownLine && (
            <SelectionBand
              line={shownLine}
              onSelectPage={selectPage}
              onSelectAll={selectEverything}
              onClear={clearSelection}
            />
          )}
          {mode === "table" ? (
            <BookTable
              rows={view.pageRows}
              total={view.rows.length}
              pageStart={(view.page - 1) * view.pageSize}
              sorting={view.sorting}
              prefs={tablePrefs}
              layout={layout}
              selection={ticked}
              everything={scope === "all" ? selected.length : 0}
              onToggle={onToggle}
              onRange={onRange}
              onToggleAll={onToggleAll}
              selected={selected}
              shelves={shelves}
              onMoveShelf={onMoveShelf}
            />
          ) : (
            <CoversGrid
              rows={view.pageRows}
              pageStart={(view.page - 1) * view.pageSize}
              total={view.rows.length}
              layout={layout}
              selecting={selecting}
              selection={ticked}
              onPress={onPress}
              onToggle={onToggle}
              onRange={onRange}
            />
          )}
          {showsPager(view.rows.length, view.pageSize) && (
            <Pager
              page={view.page}
              pageCount={view.pageCount}
              pageSize={view.pageSize}
              total={view.rows.length}
              desktop={desktop}
              onPage={turnPage}
              onPageSize={setPageSize}
            />
          )}
        </div>
      )}

      {panel && (
        <Panel
          anchor={panel.anchor}
          fallback={filterButtonNow}
          desktop={desktop}
          align={panel.align}
          onClose={() => setPanel(null)}
        >
          {panel.kind === "filter" ? (
            <FilterPanel
              books={view.books}
              collection={collection}
              filters={view.filters}
              query={view.query}
              withSort={!desktop || mode === "covers"}
              sorting={view.sorting}
              onSortingChange={setSorting}
              startColumn={panel.column}
              onColumns={phoneColumns ? () => step("columns") : undefined}
              focusColumns={phoneColumns && panel.stepped === true}
              onClose={() => setPanel(null)}
            />
          ) : (
            <ColumnPicker
              layout={layout}
              collection={collection}
              back={phoneColumns ? { label: "Filter and sort", onClick: () => step("filter") } : undefined}
              onClose={() => setPanel(null)}
            />
          )}
        </Panel>
      )}
    </Page>
  );
}

interface SelectionBandProps {
  line: SelectionLine;
  onSelectPage: () => void;
  onSelectAll: () => void;
  onClear: () => void;
}

function SelectionBand({ line, onSelectPage, onSelectAll, onClear }: SelectionBandProps) {
  const n = (count: number) => count.toLocaleString("en-GB");
  const [text, action, onClick] =
    line.kind === "page"
      ? ["", `Select all ${n(line.page)} on this page`, onSelectPage]
      : line.kind === "more"
        ? [
            line.page === 1
              ? "The 1 book on this page is selected."
              : `All ${n(line.page)} books on this page are selected.`,
            `Select all ${n(line.total)} books`,
            onSelectAll,
          ]
        : [
            line.total === 1 ? "The 1 book is selected." : `All ${n(line.total)} books are selected.`,
            "Clear selection",
            onClear,
          ];
  return (
    <div className="mb-3 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0 rounded-control bg-accent-tint px-3.5 py-1 text-center text-meta text-on-accent-tint max-md:py-0 max-md:text-body">
      <span className="empty:hidden max-md:pt-2.5" role="status">
        {text}
      </span>
      <button
        type="button"
        className={buttonClass(
          { variant: "quiet", size: "regular" },
          "min-h-7.5 text-meta font-semibold max-md:min-h-touch max-md:text-body",
        )}
        onClick={onClick}
      >
        {action}
      </button>
    </div>
  );
}

function NoMatch({ query, filtered }: { query: string; filtered: boolean }) {
  const q = query.trim();
  const text = q
    ? filtered
      ? `Nothing matches “${q}” with these filters.`
      : `Nothing matches “${q}”. The search looks at titles, authors, publishers, series, ISBNs, tags and notes.`
    : "Nothing matches these filters.";
  return (
    <LibraryMessage
      title="No books match"
      action={
        <Button
          pill
          onClick={() => {
            clearFilters();
            setSearchQuery("");
          }}
        >
          {filtered ? "Clear filters" : "Clear search"}
        </Button>
      }
    >
      {text}
    </LibraryMessage>
  );
}
