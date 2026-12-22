import {
  draftMetadataSource,
  type Book,
  type BookCreate,
  type Collection,
  type Draft,
  type LookupSource,
  type LookupResponse,
  type Status,
} from "@shelfmark/shared";
import type { OfflineAnswer } from "../offline/library";
import type { ScannedCode } from "../scanner/detector";
import { EMPTY_FORM, joinAuthors, type FormFields, type FormValues } from "./form";
import type { Failure } from "./words";

export type Mode = "scan" | "isbn" | "manual";

export type CoverPlan =
  | { kind: "candidates"; urls: readonly string[] }
  | { kind: "copy"; fromId: number; coverUpdatedAt: string | null }
  | { kind: "none" };

export type Details = Omit<BookCreate, "shelf" | "status" | "collection">;

export interface Proposal {
  details: Details;
  origin: readonly LookupSource[] | "copy";
  cover: CoverPlan;
}

export interface FormBase {
  details: Partial<Details>;
  cover: CoverPlan;
}

export type FormInitial = Omit<FormValues, "shelf"> & { shelf?: string | null };

export type FormReason = "manual" | "not-found" | "untitled" | "edit" | "barcode" | "failed" | "copy";

export interface SaveState {
  saving: boolean;
  failure: Failure | null;
}

export type Step =
  | { kind: "ready"; id: number }
  | { kind: "typing"; id: number; code: string }
  | { kind: "looking"; id: number; isbn13: string }
  | { kind: "other"; id: number; code: string }
  | { kind: "failed"; id: number; isbn13: string; failure: Failure }
  | { kind: "offline"; id: number; isbn13: string; answer: OfflineAnswer }
  | { kind: "owned"; id: number; lookup: LookupResponse }
  | { kind: "wishlisted"; id: number; lookup: LookupResponse; save: SaveState }
  | {
      kind: "found";
      id: number;
      lookup: LookupResponse | null;
      proposal: Proposal;
      save: SaveState;
      shelf?: string | null;
    }
  | { kind: "queue"; id: number }
  | {
      kind: "form";
      id: number;
      reason: FormReason;
      lookup: LookupResponse | null;
      initial: FormInitial;
      base: FormBase;
      save: SaveState;
    };

export type StepKind = Step["kind"];

export type Notice =
  | { id: number; kind: "saved"; bookId: number; title: string; outcome?: SavedOutcome }
  | { id: number; kind: "cover-failed"; bookId: number; title: string }
  | { id: number; kind: "queued"; isbn13: string; outcome: QueueOutcome };

export type QueueOutcome = "queued" | "already" | "failed";

export type SavedOutcome = "wishlist" | "bought";

export interface FlowState {
  mode: Mode;
  step: Step;
  next: number;
  added: number;
  lastShelf: string | null | undefined;
  notice: Notice | null;
  queued: number | null;
}

export type FlowEvent =
  | { type: "mode"; mode: Mode }
  | { type: "scanned"; code: ScannedCode; known?: LookupResponse }
  | { type: "submit-isbn"; isbn13: string; known?: LookupResponse }
  | { type: "looked-up"; id: number; lookup: LookupResponse }
  | { type: "lookup-failed"; id: number; failure: Failure }
  | { type: "answered-offline"; id: number; answer: OfflineAnswer }
  | { type: "retry" }
  | { type: "queued"; isbn13: string; outcome: QueueOutcome }
  | { type: "show-queue" }
  | { type: "open-queued"; id: number; isbn13: string; lookup: LookupResponse | null; shelf: string | null }
  | { type: "type-isbn" }
  | { type: "by-hand" }
  | { type: "edit"; shelf: string | null; status: Status }
  | { type: "another-copy"; proposal: Proposal | null }
  | { type: "discard" }
  | { type: "save" }
  | { type: "saved"; book: { id: number; title: string; shelf: string | null }; outcome?: SavedOutcome }
  | { type: "save-failed"; failure: Failure }
  | { type: "refused"; lookup: LookupResponse }
  | { type: "cover-failed"; book: { id: number; title: string } }
  | { type: "dismiss-notice"; id: number };

const IDLE: SaveState = { saving: false, failure: null };

export function initialFlow(mode: Mode, carried?: Pick<FlowState, "added" | "lastShelf">): FlowState {
  return {
    mode,
    step: restingStep(mode, 1),
    next: 2,
    added: carried?.added ?? 0,
    lastShelf: carried?.lastShelf,
    notice: null,
    queued: null,
  };
}

function restingStep(mode: Mode, id: number): Step {
  if (mode !== "manual") return { kind: "ready", id };
  return {
    kind: "form",
    id,
    reason: "manual",
    lookup: null,
    initial: { ...EMPTY_FORM, shelf: undefined },
    base: NO_BASE,
    save: IDLE,
  };
}

const NO_BASE: FormBase = { details: {}, cover: { kind: "none" } };

export function scannerPaused(state: FlowState): boolean {
  return state.mode !== "scan" || state.step.kind !== "ready";
}

export function isSaving(step: Step): boolean {
  return (step.kind === "found" || step.kind === "form" || step.kind === "wishlisted") && step.save.saving;
}

/** Leaving a sheet with an answer ends the waiting scan it came from. Any other sheet leaves it in the queue. */
export function endsQueuedScan(step: Step): boolean {
  return step.kind === "found" || step.kind === "form" || step.kind === "owned" || step.kind === "wishlisted";
}

export function currentIsbn(step: Step): string | null {
  switch (step.kind) {
    case "looking":
      return step.isbn13;
    case "owned":
    case "wishlisted":
      return step.lookup.isbn13;
    case "offline":
      return step.isbn13;
    case "found":
    case "form":
      return step.lookup?.isbn13 ?? null;
    default:
      return null;
  }
}

export function proposalFromDraft(draft: Draft & { title: string }): Proposal {
  return {
    details: {
      title: draft.title,
      subtitle: draft.subtitle,
      authors: draft.authors,
      publisher: draft.publisher,
      publishedYear: draft.publishedYear,
      pages: draft.pages,
      language: draft.language,
      description: draft.description,
      subjects: draft.subjects,
      isbn13: draft.isbn13,
      metadataSource: draftMetadataSource(draft.sources),
    },
    origin: draft.sources,
    cover:
      draft.coverCandidates.length > 0
        ? { kind: "candidates", urls: draft.coverCandidates.map((c) => c.url) }
        : { kind: "none" },
  };
}

export function proposalFromBook(book: Book, draft: Draft | null): Proposal {
  const candidates = draft?.coverCandidates.map((c) => c.url) ?? [];
  return {
    details: {
      title: book.title,
      subtitle: book.subtitle,
      authors: book.authors,
      publisher: book.publisher,
      publishedYear: book.publishedYear,
      pages: book.pages,
      language: book.language,
      series: book.series,
      seriesNumber: book.seriesNumber,
      description: book.description,
      subjects: book.subjects,
      isbn13: book.isbn13,
      barcode: book.barcode,
      metadataSource: book.metadataSource,
    },
    origin: "copy",
    cover: book.hasCover
      ? { kind: "copy", fromId: book.id, coverUpdatedAt: book.coverUpdatedAt }
      : candidates.length > 0
        ? { kind: "candidates", urls: candidates }
        : { kind: "none" },
  };
}

export function newestCopy(owned: LookupResponse["owned"]): LookupResponse["owned"][number] | null {
  return owned.reduce<LookupResponse["owned"][number] | null>(
    (a, b) => (a === null || b.createdAt > a.createdAt ? b : a),
    null,
  );
}

export function copyProposal(lookup: LookupResponse, books: readonly Book[]): Proposal | null {
  const newest = newestCopy(lookup.owned);
  const saved = newest === null ? undefined : books.find((book) => book.id === newest.id);
  if (saved) return proposalFromBook(saved, lookup.draft);
  const { draft } = lookup;
  if (draft?.title) return { ...proposalFromDraft({ ...draft, title: draft.title }), origin: "copy" };
  return null;
}

export function bodyFromProposal(
  proposal: Proposal,
  shelf: string | null,
  status: Status,
  collection: Collection = "owned",
): BookCreate {
  return { ...proposal.details, shelf, status, ...(collection === "wishlist" ? { collection } : {}) };
}

export function lookupFromLibrary(
  isbn13: string,
  books: readonly Book[],
  shown: LookupResponse | null,
): LookupResponse {
  const copies = books.filter((book) => book.isbn13 === isbn13);
  const same = shown?.isbn13 === isbn13 ? shown : null;
  return {
    isbn13,
    draft: same?.draft ?? null,
    tried: same?.tried ?? [],
    owned: copies
      .filter((book) => book.collection === "owned")
      .map(({ id, shelf, createdAt }) => ({ id, shelf, createdAt })),
    wishlisted: copies.filter((book) => book.collection === "wishlist").map(({ id }) => ({ id })),
  };
}

export function wishlistedCopy(lookup: LookupResponse): LookupResponse["wishlisted"][number] | null {
  return lookup.wishlisted[0] ?? null;
}

export function todayIso(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function bodyFromForm(fields: FormFields, base: FormBase): BookCreate {
  return {
    ...base.details,
    title: fields.title,
    subtitle: fields.subtitle,
    authors: fields.authors,
    publisher: fields.publisher,
    publishedYear: fields.publishedYear,
    isbn13: fields.isbn13,
    shelf: fields.shelf,
    status: fields.status,
  };
}

function initialFromDetails(details: Partial<Details>, extra: Partial<FormInitial> = {}): FormInitial {
  return {
    ...EMPTY_FORM,
    shelf: undefined,
    title: details.title ?? "",
    subtitle: details.subtitle ?? "",
    author: joinAuthors(details.authors ?? []),
    publisher: details.publisher ?? "",
    year: details.publishedYear ? String(details.publishedYear) : "",
    isbn: details.isbn13 ?? "",
    ...extra,
  };
}

function hiddenDetails(details: Partial<Details>): Partial<Details> {
  const {
    title: _title,
    subtitle: _subtitle,
    authors: _authors,
    publisher: _publisher,
    publishedYear: _year,
    isbn13: _isbn,
    ...rest
  } = details;
  return rest;
}

function answered(lookup: LookupResponse, id: number, shelf?: string | null): Step {
  const chosen: Partial<FormInitial> = shelf === undefined ? {} : { shelf };
  if (lookup.owned.length > 0) return { kind: "owned", id, lookup };
  if (lookup.wishlisted.length > 0) return { kind: "wishlisted", id, lookup, save: IDLE };
  const { draft } = lookup;
  if (draft !== null && draft.title) {
    const found: Step = {
      kind: "found",
      id,
      lookup,
      proposal: proposalFromDraft({ ...draft, title: draft.title }),
      save: IDLE,
    };
    return shelf === undefined ? found : { ...found, shelf };
  }
  if (draft !== null) {
    const { details, cover } = proposalFromDraft({ ...draft, title: "" });
    return {
      kind: "form",
      id,
      reason: "untitled",
      lookup,
      initial: initialFromDetails(details, chosen),
      base: { details: hiddenDetails(details), cover },
      save: IDLE,
    };
  }
  return {
    kind: "form",
    id,
    reason: "not-found",
    lookup,
    initial: initialFromDetails({ isbn13: lookup.isbn13 }, chosen),
    base: NO_BASE,
    save: IDLE,
  };
}

const KEEPS_THE_SCAN: ReadonlySet<FlowEvent["type"]> = new Set([
  "edit",
  "another-copy",
  "refused",
  "retry",
  "looked-up",
  "lookup-failed",
  "answered-offline",
  "by-hand",
]);

export function flowReducer(state: FlowState, event: FlowEvent): FlowState {
  const next = reduce(state, event);
  if (next === state) return state;
  if (event.type === "open-queued") return { ...next, queued: next.step === state.step ? state.queued : event.id };
  const same = next.step.id === state.step.id || KEEPS_THE_SCAN.has(event.type);
  return same || next.queued === null ? next : { ...next, queued: null };
}

function reduce(state: FlowState, event: FlowEvent): FlowState {
  const { step } = state;
  const id = state.next;
  const go = (next: Step, extra: Partial<FlowState> = {}): FlowState => ({
    ...state,
    ...extra,
    step: next,
    next: id + 1,
  });
  const saving = isSaving(step);

  switch (event.type) {
    case "mode":
      if (event.mode === state.mode) return state;
      return go(restingStep(event.mode, id), { mode: event.mode });

    case "scanned": {
      if (state.mode !== "scan" || step.kind !== "ready") return state;
      const { code, known } = event;
      if (code.kind !== "isbn") return go({ kind: "other", id, code: code.code });
      return go(known ? answered(known, id) : { kind: "looking", id, isbn13: code.isbn13 });
    }

    case "submit-isbn":
      if (saving || state.mode === "manual") return state;
      if (state.mode === "scan" && step.kind !== "typing") return state;
      if (currentIsbn(step) === event.isbn13 && step.kind !== "failed" && step.kind !== "offline") return state;
      return go(event.known ? answered(event.known, id) : { kind: "looking", id, isbn13: event.isbn13 });

    case "looked-up":
      if (step.kind !== "looking" || step.id !== event.id) return state;
      return go(answered(event.lookup, id));

    case "lookup-failed":
      if (step.kind !== "looking" || step.id !== event.id) return state;
      return go({ kind: "failed", id, isbn13: step.isbn13, failure: event.failure });

    case "answered-offline":
      if (step.kind !== "looking" || step.id !== event.id) return state;
      return go({ kind: "offline", id, isbn13: step.isbn13, answer: event.answer });

    case "retry":
      if (step.kind === "failed" || step.kind === "offline") return go({ kind: "looking", id, isbn13: step.isbn13 });
      if (step.kind === "form" && step.reason === "not-found" && step.lookup && !saving) {
        return go({ kind: "looking", id, isbn13: step.lookup.isbn13 });
      }
      return state;

    case "queued": {
      const notice: Notice = { id: id + 1, kind: "queued", isbn13: event.isbn13, outcome: event.outcome };
      const waiting = (step.kind === "offline" || step.kind === "failed") && step.isbn13 === event.isbn13;
      if (event.outcome === "failed" || !waiting) return { ...state, notice: { ...notice, id }, next: id + 1 };
      return { ...state, step: restingStep(state.mode, id), notice, next: id + 2 };
    }

    case "show-queue":
      if (step.kind !== "ready") return state;
      return go({ kind: "queue", id });

    case "open-queued": {
      if (step.kind !== "queue" && step.kind !== "ready") return state;
      if (event.lookup !== null) return go(answered(event.lookup, id, event.shelf));
      return go({
        kind: "form",
        id,
        reason: "failed",
        lookup: null,
        initial: initialFromDetails({ isbn13: event.isbn13 }, { shelf: event.shelf }),
        base: NO_BASE,
        save: IDLE,
      });
    }

    case "type-isbn":
      if (step.kind !== "other") return state;
      return go({ kind: "typing", id, code: step.code });

    case "by-hand":
      if (step.kind === "other" || step.kind === "typing") {
        return go({
          kind: "form",
          id,
          reason: "barcode",
          lookup: null,
          initial: initialFromDetails({}),
          base: { details: { barcode: step.code }, cover: { kind: "none" } },
          save: IDLE,
        });
      }
      if (step.kind === "failed") {
        return go({
          kind: "form",
          id,
          reason: "failed",
          lookup: null,
          initial: initialFromDetails({ isbn13: step.isbn13 }),
          base: NO_BASE,
          save: IDLE,
        });
      }
      return state;

    case "edit":
      if (step.kind !== "found" || saving) return state;
      return go({
        kind: "form",
        id,
        reason: "edit",
        lookup: step.lookup,
        initial: initialFromDetails(step.proposal.details, { shelf: event.shelf, status: event.status }),
        base: { details: hiddenDetails(step.proposal.details), cover: step.proposal.cover },
        save: IDLE,
      });

    case "another-copy":
      if (step.kind !== "owned") return state;
      if (event.proposal !== null) {
        return go({ kind: "found", id, lookup: step.lookup, proposal: event.proposal, save: IDLE });
      }
      return go({
        kind: "form",
        id,
        reason: "copy",
        lookup: step.lookup,
        initial: initialFromDetails({ isbn13: step.lookup.isbn13 }),
        base: NO_BASE,
        save: IDLE,
      });

    case "discard":
      if (saving || (step.kind === "form" && step.reason === "manual")) return state;
      return go(restingStep(state.mode, id));

    case "save":
      if ((step.kind !== "found" && step.kind !== "form" && step.kind !== "wishlisted") || saving) return state;
      return { ...state, step: { ...step, save: { saving: true, failure: null } } };

    case "saved": {
      const { outcome } = event;
      const counted: Partial<FlowState> = {
        added: state.added + 1,
        lastShelf: outcome === "wishlist" ? state.lastShelf : event.book.shelf,
        notice: { id, kind: "saved", bookId: event.book.id, title: event.book.title, outcome },
      };
      if (!saving) return { ...state, ...counted, next: id + 1 };
      return {
        ...state,
        ...counted,
        notice: { id: id + 1, kind: "saved", bookId: event.book.id, title: event.book.title, outcome },
        step: restingStep(state.mode, id),
        next: id + 2,
      };
    }

    case "save-failed":
      if (!saving || (step.kind !== "found" && step.kind !== "form" && step.kind !== "wishlisted")) return state;
      return { ...state, step: { ...step, save: { saving: false, failure: event.failure } } };

    case "refused":
      if (!saving) return state;
      return go(answered(event.lookup, id));

    case "cover-failed":
      return {
        ...state,
        notice: { id, kind: "cover-failed", bookId: event.book.id, title: event.book.title },
        next: id + 1,
      };

    case "dismiss-notice":
      if (state.notice?.id !== event.id) return state;
      return { ...state, notice: null };
  }
}
