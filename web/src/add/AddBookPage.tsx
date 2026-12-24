import { cn } from "../lib/cn";
import type { Book, BookCreate, Collection } from "@shelfmark/shared";
import { useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from "react";
import { createBook, patchBook, reloadBooks, useBooks } from "../books/store";
import { isApiError } from "../api";
import { sessionFirst } from "../auth/session";
import { answerFor, loadLibraryCopy } from "../offline/library";
import { findScan, queueScan, startScanQueue, takeScan, takeScansOf, useScanQueue } from "../offline/queueStore";
import { CheckIcon } from "../components/icons";
import { Page } from "../layout/Page";
import { DESKTOP_QUERY, useIsDesktop } from "../layout/viewport";
import { Button } from "../components/Button";
import type { Zoom } from "../scanner/camera";
import {
  CameraReadout,
  CameraScanner,
  type CameraInfo,
  type ScannerHandle,
  type ScannerState,
} from "../scanner/CameraScanner";
import type { ScannedCode } from "../scanner/detector";
import { attachCover, lookupIsbn } from "./api";
import type { CoverPhoto } from "./CoverCapture";
import {
  bodyFromForm,
  bodyFromProposal,
  copyProposal,
  currentIsbn,
  endsQueuedScan,
  flowReducer,
  initialFlow,
  isSaving,
  lookupFromLibrary,
  scannerPaused,
  todayIso,
} from "./flow";
import type { CoverPlan, FlowState, Mode, Notice, SavedOutcome, Step } from "./types";
import { BarcodeIcon, TorchIcon } from "./icons";
import { IsbnField, type IsbnFieldHandle } from "./IsbnField";
import { createLookupMemo } from "./memo";
import { TabsPanel, TabsRoot } from "../components/ui/Tabs";
import { Toggle } from "../components/ui/ToggleGroup";
import { ModeSwitch } from "./ModeSwitch";
import { ResultSheet, type SheetActions } from "./ResultSheet";
import { shelvesInUse } from "./shelves";
import { whenSlow } from "./slow";
import {
  announcement,
  lookupFailure,
  noOfflineCopy,
  queuedLine,
  saveFailure,
  sessionCount,
  waitingLine,
} from "./words";

const session: { mode: Mode | null; added: number; lastShelf: string | null | undefined } = {
  mode: null,
  added: 0,
  lastShelf: undefined,
};

function startFlow(): FlowState {
  const mode = session.mode ?? (window.matchMedia(DESKTOP_QUERY).matches ? "isbn" : "scan");
  return initialFlow(mode, session);
}

/** The number that a sheet was opened with, also when its lookup failed. */
function numberOn(step: Step): string | null {
  if (step.kind === "failed") return step.isbn13;
  return currentIsbn(step) ?? (step.kind === "form" ? step.initial.isbn : null);
}

const NOTICE_MS = 5000;

export function AddBookPage({ target = "owned" }: { target?: Collection } = {}) {
  const desktop = useIsDesktop();
  const [state, dispatch] = useReducer(flowReducer, undefined, startFlow);
  const { mode, step, notice, added } = state;
  const { books } = useBooks();
  const { items: queue } = useScanQueue();
  const shelves = useMemo(() => shelvesInUse(books), [books]);
  const defaultShelf = state.lastShelf !== undefined ? state.lastShelf : (shelves[0] ?? null);
  const isbnField = useRef<IsbnFieldHandle>(null);
  const result = useRef<HTMLDivElement>(null);
  const saving = useRef(false);
  const [torch, setTorch] = useState(false);
  const [torchAvailable, setTorchAvailable] = useState(false);
  const [zoom, setZoom] = useState<Zoom>(2);
  const [zoomAvailable, setZoomAvailable] = useState(false);
  const [readout] = useState(() => new URLSearchParams(window.location.search).has("camera"));
  const [camera, setCamera] = useState<CameraInfo | null>(null);
  const [decodeMs, setDecodeMs] = useState<number | null>(null);
  const [focusOnEnter, setFocusOnEnter] = useState(true);
  const [memo] = useState(createLookupMemo);
  const scanner = useRef<ScannerHandle>(null);
  const pressButton = useRef<HTMLButtonElement>(null);
  const [scannerState, setScannerState] = useState<ScannerState>("asking");
  const [press, setPress] = useState<"idle" | "reading" | "gave-up">("idle");

  useEffect(() => startScanQueue(lookupIsbn), []);

  useEffect(() => {
    session.mode = mode;
    session.added = added;
    session.lastShelf = state.lastShelf;
  }, [mode, added, state.lastShelf]);

  const lookingId = step.kind === "looking" ? step.id : null;
  const lookingIsbn = step.kind === "looking" ? step.isbn13 : null;
  const lookingAgain = step.kind === "looking" && step.again === true;
  useEffect(() => {
    if (lookingId === null || lookingIsbn === null) return;
    const controller = new AbortController();
    const ask = () => lookupIsbn(lookingIsbn, { signal: controller.signal });
    const session = lookingAgain ? sessionFirst() : undefined;
    const notSlow = whenSlow(loadLibraryCopy, (copy) =>
      dispatch({ type: "slow-lookup", id: lookingId, answer: copy && answerFor(copy, lookingIsbn) }),
    );
    (session === undefined ? ask() : session.then(ask)).then(
      (lookup) => {
        notSlow();
        memo.keep(lookup);
        dispatch({ type: "looked-up", id: lookingId, lookup });
      },
      async (error: unknown) => {
        notSlow();
        if (controller.signal.aborted) return;
        if (isApiError(error, "network")) {
          const copy = await loadLibraryCopy();
          if (controller.signal.aborted) return;
          dispatch(
            copy === null
              ? { type: "lookup-failed", id: lookingId, failure: noOfflineCopy() }
              : { type: "answered-offline", id: lookingId, answer: answerFor(copy, lookingIsbn) },
          );
          return;
        }
        dispatch({ type: "lookup-failed", id: lookingId, failure: lookupFailure(error) });
      },
    );
    return () => {
      notSlow();
      controller.abort();
    };
  }, [lookingId, lookingIsbn, lookingAgain, memo]);

  const canPress = mode === "scan" && step.kind === "ready" && scannerState === "scanning";
  const scan = async () => {
    if (scanner.current === null) return;
    if (press === "reading") {
      scanner.current.stop();
      return;
    }
    setPress("reading");
    let code: ScannedCode | null;
    try {
      code = await scanner.current.read();
    } catch {
      setPress("idle");
      return;
    }
    setPress(code === null ? "gave-up" : "idle");
    if (code !== null)
      dispatch({ type: "scanned", code, known: code.kind === "isbn" ? memo.get(code.isbn13) : undefined });
  };
  useEffect(() => {
    if (canPress && document.activeElement === document.body) pressButton.current?.focus({ preventScroll: true });
  }, [canPress]);

  const noticeId = notice?.id;
  useEffect(() => {
    if (noticeId === undefined) return;
    const timer = setTimeout(() => dispatch({ type: "dismiss-notice", id: noticeId }), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [noticeId]);

  const answerId = mode === "isbn" && step.kind !== "ready" && step.kind !== "looking" ? step.id : null;
  useEffect(() => {
    if (answerId !== null && !desktop) result.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [answerId, desktop]);

  const fromQueue = state.queued?.id ?? null;

  const save = async (given: BookCreate, cover: CoverPlan, photo: CoverPhoto | null) => {
    const body: BookCreate =
      target === "wishlist" && given.collection !== "wishlist"
        ? { ...given, collection: "wishlist", shelf: null, status: "unread" }
        : given;
    if (saving.current) return;
    saving.current = true;
    const scan = fromQueue;
    dispatch({ type: "save" });
    const shown = "lookup" in step ? step.lookup : null;
    const knownCopies =
      shown?.isbn13 === body.isbn13 ? (shown?.owned.length ?? 0) + (shown?.wishlisted.length ?? 0) : 0;
    let book: Book;
    try {
      book = await createBook({ ...body, knownCopies });
      // "Saved" waits for the removal: a page closed before it has said nothing.
      await takeScansOf(book.isbn13, scan);
    } catch (error) {
      if (isApiError(error, "conflict") && body.isbn13) {
        memo.forget(body.isbn13);
        const lookup = lookupFromLibrary(body.isbn13, await reloadBooks(), shown);
        if (lookup.owned.length > 0 || lookup.wishlisted.length > 0) {
          dispatch({ type: "refused", lookup });
          return;
        }
      }
      dispatch({ type: "save-failed", failure: saveFailure(error, body) });
      return;
    } finally {
      saving.current = false;
    }
    if (book.isbn13 !== null) memo.forget(book.isbn13);
    dispatch({
      type: "saved",
      book: { id: book.id, title: book.title, shelf: book.shelf },
      outcome: body.collection === "wishlist" ? "wishlist" : undefined,
    });
    isbnField.current?.reset(numberOn(step));
    setFocusOnEnter(true);
    if ((await attachCover(book.id, cover, photo?.blob ?? null)) === "failed") {
      dispatch({ type: "cover-failed", book: { id: book.id, title: book.title } });
    }
  };

  const buy = async (bookId: number, shelf: string | null) => {
    if (saving.current) return;
    saving.current = true;
    const scan = fromQueue;
    dispatch({ type: "save" });
    let book: Book;
    try {
      book = await patchBook(bookId, { collection: "owned", shelf, acquiredOn: todayIso() });
      await takeScansOf(book.isbn13, scan);
    } catch (error) {
      dispatch({ type: "save-failed", failure: saveFailure(error, { isbn13: currentIsbn(step) }) });
      return;
    } finally {
      saving.current = false;
    }
    if (book.isbn13 !== null) memo.forget(book.isbn13);
    dispatch({ type: "saved", book: { id: book.id, title: book.title, shelf: book.shelf }, outcome: "bought" });
    isbnField.current?.reset(numberOn(step));
    setFocusOnEnter(true);
  };

  const on: SheetActions = {
    saveProposal: (proposal, shelf, status, photo) =>
      void save(bodyFromProposal(proposal, shelf, status), proposal.cover, photo),
    saveToWishlist: (proposal, photo) =>
      void save(bodyFromProposal(proposal, null, "unread", "wishlist"), proposal.cover, photo),
    buy: (bookId, shelf) => void buy(bookId, shelf),
    saveForm: (fields, base, photo) => void save(bodyFromForm(fields, base), base.cover, photo),
    discard: () => {
      if (fromQueue !== null && !isSaving(step) && endsQueuedScan(step)) void takeScan(fromQueue);
      dispatch({ type: "discard" });
      isbnField.current?.reset(numberOn(step));
    },
    edit: (shelf, status) => dispatch({ type: "edit", shelf, status }),
    anotherCopy: () => {
      if (step.kind === "owned") dispatch({ type: "another-copy", proposal: copyProposal(step.lookup, books) });
    },
    typeIsbn: () => dispatch({ type: "type-isbn" }),
    byHand: () => dispatch({ type: "by-hand" }),
    retry: () => dispatch({ type: "retry" }),
    lookLater: (isbn13, shelf) =>
      void queueScan(isbn13, shelf).then((outcome) => dispatch({ type: "queued", isbn13, outcome })),
    openQueued: (id) =>
      void findScan(id).then(async (item) => {
        if (item === null) return;
        const { isbn13, lookup, shelf } = item;
        const copy = navigator.onLine ? null : await loadLibraryCopy();
        const phone = copy === null ? null : answerFor(copy, isbn13);
        dispatch({ type: "open-queued", id, isbn13, lookup, shelf, books, phone });
      }),
    removeQueued: (id) => void takeScan(id),
    submitIsbn: (isbn13) => dispatch({ type: "submit-isbn", isbn13, known: memo.get(isbn13) }),
  };

  const changeMode = (next: Mode, viaKeyboard = false) => {
    setTorch(false);
    setTorchAvailable(false);
    setZoom(2);
    setZoomAvailable(false);
    setPress("idle");
    setFocusOnEnter(!viaKeyboard);
    dispatch({ type: "mode", mode: next });
  };

  const switcher = <ModeSwitch overCamera={!desktop && mode === "scan"} disabled={isSaving(step)} />;
  const sessionLine =
    added > 0 || notice !== null ? (
      <SessionStatus added={added} notice={notice} desktop={desktop} overCamera={mode === "scan"} />
    ) : null;
  const waiting =
    queue.length > 0 && step.kind === "ready" ? (
      <button
        type="button"
        className={cn(
          "cursor-pointer rounded-pill border border-hairline bg-surface px-3 py-1.25 text-small leading-tight text-ink-2",
          desktop ? "ml-2" : "bg-ground/92",
        )}
        onClick={() => dispatch({ type: "show-queue" })}
      >
        {waitingLine(queue)}
      </button>
    ) : null;
  const status =
    sessionLine === null && waiting === null ? null : (
      <>
        {sessionLine}
        {waiting}
      </>
    );
  const sheet = (floating: boolean, takeFocus: boolean) =>
    step.kind === "ready" ? null : (
      <ResultSheet
        step={step}
        mode={mode}
        floating={floating}
        takeFocus={takeFocus}
        shelves={shelves}
        defaultShelf={defaultShelf}
        books={books}
        queue={queue}
        on={on}
      />
    );

  return (
    <Page
      title={target === "wishlist" ? "Add to your wishlist" : "Add a book"}
      bleed
      narrow
      caption={desktop ? status : undefined}
    >
      <TabsRoot
        value={mode}
        onValueChange={(next: Mode, details) => changeMode(next, !(details.event instanceof MouseEvent))}
        render={
          <div
            className={cn(
              "relative flex flex-[1_0_auto] flex-col [--add-top-room:96px] [--text-isbn:16px] [--text-result-title:20px] [--text-sheet-heading:17px]",
              "md:gap-5 md:[--add-top-room:0px]",
            )}
          />
        }
      >
        <p className="sr-only" role="status">
          {announcement(state, mode !== "scan")}
        </p>
        {desktop ? (
          <div className="flex">{switcher}</div>
        ) : (
          <div
            className="flex flex-col items-center gap-2 px-gutter-phone pt-4 pb-3 data-over-camera:pointer-events-none data-over-camera:absolute data-over-camera:inset-x-0 data-over-camera:top-0 data-over-camera:bottom-auto data-over-camera:z-[calc(var(--z-index-bar)+1)] data-over-camera:[&>*]:pointer-events-auto"
            data-over-camera={mode === "scan" || undefined}
          >
            {switcher}
            {status}
          </div>
        )}
        <TabsPanel value={mode} className="flex flex-[1_0_auto] flex-col">
          {mode === "scan" && (
            <div className="relative isolate min-h-105 flex-[1_0_auto] overflow-hidden bg-camera after:pointer-events-none after:absolute after:inset-0 after:z-1 after:content-[''] after:[background:radial-gradient(ellipse_at_50%_45%,transparent_55%,color-mix(in_srgb,var(--color-camera)_50%,transparent))] md:h-[clamp(420px,calc(100dvh_-_260px),660px)] md:flex-none md:rounded-container">
              <CameraScanner
                ref={scanner}
                inStage
                paused={scannerPaused(state)}
                torch={torch}
                zoom={zoom}
                onFallback={() => changeMode("isbn")}
                onStateChange={setScannerState}
                onTorchAvailable={setTorchAvailable}
                onZoomAvailable={setZoomAvailable}
                onCamera={readout ? setCamera : undefined}
                onDecode={readout ? setDecodeMs : undefined}
              />
              {(torchAvailable || zoomAvailable) && (
                <div className="absolute top-[calc(var(--add-top-room)_-_32px)] right-3 z-2 flex flex-col gap-2 md:top-3">
                  {torchAvailable && (
                    <Toggle
                      className="flex h-touch w-touch items-center justify-center rounded-pill bg-ground/92 text-ink transition-[background-color,color] duration-(--duration-fast) ease-out aria-pressed:bg-accent-tint aria-pressed:text-on-accent-tint"
                      pressed={torch}
                      onPressedChange={setTorch}
                      aria-label="Torch"
                    >
                      <TorchIcon size={20} on={torch} />
                    </Toggle>
                  )}
                  {zoomAvailable && (
                    <button
                      type="button"
                      className="flex h-touch w-touch items-center justify-center rounded-pill bg-ground/92 text-small font-semibold text-ink tabular-nums transition-[background-color,color] duration-(--duration-fast) ease-out"
                      aria-label={`Zoom ${zoom}×`}
                      onClick={() => setZoom((at) => (at === 2 ? 1 : 2))}
                    >
                      {zoom}×
                    </button>
                  )}
                </div>
              )}
              {readout && (
                <CameraReadout
                  className="absolute top-(--add-top-room) left-3 z-2 max-w-[min(330px,calc(100%_-_24px_-_var(--spacing-touch)_-_12px))] md:top-3"
                  camera={camera}
                  decodeMs={decodeMs}
                />
              )}
              {canPress && (
                <div className="absolute right-3 bottom-3 left-3 z-2 mx-auto flex max-w-110 flex-col items-center gap-2.5">
                  <p
                    className="text-center text-small leading-tight data-shown:rounded-pill data-shown:bg-ground/92 data-shown:px-3 data-shown:py-1.25 data-shown:text-ink-2"
                    role="status"
                    data-shown={press === "gave-up" || undefined}
                  >
                    {press === "gave-up" ? "Nothing read for a minute. Tap “Scan the barcode” to try again." : ""}
                  </p>
                  <Button
                    ref={pressButton}
                    variant="primary"
                    size="large"
                    block
                    icon={press === "reading" ? undefined : <BarcodeIcon size={20} />}
                    onClick={() => void scan()}
                  >
                    {press === "reading" ? "Stop reading" : "Scan the barcode"}
                  </Button>
                </div>
              )}
              {sheet(true, true)}
            </div>
          )}
          {mode === "isbn" && (
            <div className="flex flex-col gap-4 pt-1 pr-gutter-phone pb-6 pl-gutter-phone md:max-w-160 md:gap-5 md:p-0">
              <IsbnField
                ref={isbnField}
                onSubmit={on.submitIsbn}
                keepFocus={desktop}
                busy={step.kind === "looking"}
                draftOpen={step.kind !== "ready" && step.kind !== "looking"}
                autoFocus={focusOnEnter}
              />
              <div ref={result} className="empty:hidden">
                {sheet(false, false)}
              </div>
            </div>
          )}
          {mode === "manual" && (
            <div className="flex flex-col gap-4 pt-1 pr-gutter-phone pb-6 pl-gutter-phone md:max-w-160 md:gap-5 md:p-0">
              {sheet(false, focusOnEnter)}
            </div>
          )}
        </TabsPanel>
      </TabsRoot>
    </Page>
  );
}

function savedLine(title: string, outcome: SavedOutcome | undefined): string {
  if (outcome === "wishlist") return `Added “${title}” to your wishlist`;
  if (outcome === "bought") return `Moved “${title}” to your shelf`;
  return `Saved “${title}”`;
}

function SessionStatus({
  added,
  notice,
  desktop,
  overCamera,
}: {
  added: number;
  notice: Notice | null;
  desktop: boolean;
  overCamera: boolean;
}) {
  const count = added > 0 ? sessionCount(added) : "";
  let text: ReactNode = count;
  if (notice?.kind === "saved") {
    text = (
      <>
        <CheckIcon size={14} />
        <span>{savedLine(notice.title, notice.outcome)}</span>
        <span>· {count}</span>
      </>
    );
  } else if (notice?.kind === "queued") {
    text = <span>{queuedLine(notice)}</span>;
  } else if (notice?.kind === "cover-failed") {
    text = <span>“{notice.title}” is saved; its cover didn't download.</span>;
  }
  return (
    <span
      className={cn(
        "inline-flex max-w-full min-w-0 items-center gap-1.25 leading-tight tabular-nums [&_svg]:flex-none [&_svg]:text-accent",
        desktop ? "text-[length:inherit]" : "text-small text-muted",
        !desktop &&
          overCamera &&
          "data-shown:rounded-pill data-shown:bg-ground/92 data-shown:px-3 data-shown:py-1.25 data-shown:text-ink-2",
      )}
      data-shown={text !== "" || undefined}
    >
      {text}
    </span>
  );
}
