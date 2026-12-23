import type { Book, Draft, LookupResponse } from "@shelfmark/shared";
import { describe, expect, it } from "vitest";
import {
  bodyFromForm,
  bodyFromProposal,
  copyProposal,
  currentIsbn,
  flowReducer,
  initialFlow,
  endsQueuedScan,
  lookupFromLibrary,
  newestCopy,
  proposalFromBook,
  proposalFromDraft,
  isSaving,
  scannerPaused,
  todayIso,
  type FlowEvent,
} from "./flow";
import type { FlowState, Mode, Step } from "./types";
import type { OfflineAnswer } from "../offline/library";
import { readForm } from "./form";

const HOBBIT = "9780547928227";
const ISIDOR = "9786063205583";

function draft(extra: Partial<Draft> = {}): Draft {
  return {
    isbn13: HOBBIT,
    title: "The Hobbit",
    subtitle: null,
    authors: ["J. R. R. Tolkien"],
    publisher: "Houghton Mifflin Harcourt",
    publishedYear: 2012,
    pages: 300,
    language: "en",
    description: null,
    subjects: ["Fantasy"],
    coverCandidates: [{ url: "https://covers.openlibrary.org/b/id/1-L.jpg", source: "openlibrary" }],
    sources: ["openlibrary"],
    ...extra,
  };
}

function lookup(extra: Partial<LookupResponse> = {}): LookupResponse {
  return {
    isbn13: HOBBIT,
    draft: draft(),
    tried: [{ source: "openlibrary", outcome: "found" }],
    owned: [],
    wishlisted: [],
    ...extra,
  };
}

const NOT_FOUND = lookup({
  isbn13: ISIDOR,
  draft: null,
  tried: [
    { source: "openlibrary", outcome: "not_found" },
    { source: "googlebooks", outcome: "skipped_no_key" },
  ],
});

const WISHLISTED = lookup({ wishlisted: [{ id: 21 }] });

const NOTHING_NEW = { books: [], phone: null };

const OWNED = lookup({ owned: [{ id: 7, shelf: "Living room · A3", createdAt: "2026-03-03T10:00:00.000Z" }] });

function book(extra: Partial<Book> = {}): Book {
  return {
    id: 7,
    isbn13: HOBBIT,
    barcode: null,
    title: "The Hobbit, or There and Back Again",
    subtitle: null,
    authors: ["J. R. R. Tolkien"],
    authorSort: "Tolkien, J. R. R.",
    publisher: "Houghton Mifflin Harcourt",
    publishedYear: 2012,
    pages: 300,
    language: "en",
    series: null,
    seriesNumber: null,
    description: null,
    subjects: [],
    collection: "owned",
    format: "paperback",
    condition: "good",
    shelf: "Living room · A3",
    signed: false,
    status: "read",
    rating: 5,
    notes: "A gift",
    acquiredOn: null,
    acquiredFrom: null,
    priceMinor: null,
    currency: "RON",
    metadataSource: "openlibrary",
    tags: ["Favourite"],
    readers: [],
    hasCover: true,
    coverUpdatedAt: "2026-03-04T08:00:00.000Z",
    createdAt: "2026-03-03T10:00:00.000Z",
    updatedAt: "2026-03-03T10:00:00.000Z",
    ...extra,
  };
}

function run(mode: Mode, ...events: FlowEvent[]): FlowState {
  return events.reduce(flowReducer, initialFlow(mode));
}

function expectStep<K extends Step["kind"]>(state: FlowState, kind: K): Extract<Step, { kind: K }> {
  expect(state.step.kind).toBe(kind);
  return state.step as Extract<Step, { kind: K }>;
}

const scanIsbn = (isbn13: string): FlowEvent => ({ type: "scanned", code: { kind: "isbn", isbn13 } });

function scanAndAnswer(answer: LookupResponse, mode: Mode = "scan"): FlowState {
  const first =
    mode === "scan" ? run("scan", scanIsbn(answer.isbn13)) : run(mode, { type: "submit-isbn", isbn13: answer.isbn13 });
  const looking = expectStep(first, "looking");
  return flowReducer(first, { type: "looked-up", id: looking.id, lookup: answer });
}

describe("the scan flow", () => {
  it("starts scanning, with the scanner live", () => {
    const state = initialFlow("scan");
    expect(state.step.kind).toBe("ready");
    expect(scannerPaused(state)).toBe(false);
    expect(state.added).toBe(0);
  });

  it("scan → found → save → scanning again with no extra tap", () => {
    let state = run("scan", scanIsbn(HOBBIT));
    expect(expectStep(state, "looking").isbn13).toBe(HOBBIT);
    expect(scannerPaused(state)).toBe(true);

    state = flowReducer(state, { type: "looked-up", id: state.step.id, lookup: lookup() });
    const found = expectStep(state, "found");
    expect(found.proposal.origin).toEqual(["openlibrary"]);
    expect(scannerPaused(state)).toBe(true);

    state = flowReducer(state, { type: "save" });
    expect(expectStep(state, "found").save).toEqual({ saving: true, failure: null });
    expect(scannerPaused(state)).toBe(true);

    state = flowReducer(state, { type: "saved", book: { id: 12, title: "The Hobbit", shelf: "Study · B1" } });
    expect(state.step.kind).toBe("ready");
    expect(scannerPaused(state)).toBe(false);
    expect(state.added).toBe(1);
    expect(state.lastShelf).toBe("Study · B1");
    expect(state.notice).toMatchObject({ kind: "saved", bookId: 12, title: "The Hobbit" });
  });

  it("ignores codes while a sheet is open, and in the other modes", () => {
    const found = scanAndAnswer(lookup());
    expect(flowReducer(found, scanIsbn(ISIDOR))).toBe(found);
    expect(
      flowReducer(run("scan", { type: "scanned", code: { kind: "other", code: "2000000000008" } }), scanIsbn(ISIDOR))
        .step.kind,
    ).toBe("other");
    const typing = initialFlow("isbn");
    expect(flowReducer(typing, scanIsbn(ISIDOR))).toBe(typing);
  });

  it("not found → the form with the ISBN filled in → save", () => {
    let state = scanAndAnswer(NOT_FOUND);
    const form = expectStep(state, "form");
    expect(form.reason).toBe("not-found");
    expect(form.initial.isbn).toBe(ISIDOR);
    expect(form.initial.title).toBe("");
    expect(form.base.cover).toEqual({ kind: "none" });

    state = flowReducer(state, { type: "save" });
    expect(expectStep(state, "form").save.saving).toBe(true);
    state = flowReducer(state, { type: "saved", book: { id: 13, title: "O vară cu Isidor", shelf: null } });
    expect(state.step.kind).toBe("ready");
    expect(state.added).toBe(1);
    expect(state.lastShelf).toBeNull();
  });

  it("a draft without a title opens the form with what was found", () => {
    const state = scanAndAnswer(lookup({ draft: draft({ title: null, publisher: "Polirom" }) }));
    const form = expectStep(state, "form");
    expect(form.reason).toBe("untitled");
    expect(form.initial.publisher).toBe("Polirom");
    expect(form.base.cover.kind).toBe("candidates");
    expect(form.base.details).toMatchObject({ pages: 300, language: "en", metadataSource: "openlibrary" });
  });

  it("a wishlisted book (no owned copy) gets its own step, with “I bought it” saving through it", () => {
    let state = scanAndAnswer(WISHLISTED);
    expect(expectStep(state, "wishlisted").lookup.wishlisted).toEqual([{ id: 21 }]);
    expect(currentIsbn(state.step)).toBe(HOBBIT);

    state = flowReducer(state, { type: "save" });
    expect(isSaving(state.step)).toBe(true);
    state = flowReducer(state, { type: "save-failed", failure: { message: "no", network: false } });
    expect(expectStep(state, "wishlisted").save).toEqual({ saving: false, failure: { message: "no", network: false } });

    state = flowReducer(state, { type: "save" });
    state = flowReducer(state, {
      type: "saved",
      book: { id: 21, title: "The Hobbit", shelf: "Bedroom" },
      outcome: "bought",
    });
    expect(state.step.kind).toBe("ready");
    expect(state.lastShelf).toBe("Bedroom");
    expect(state.notice).toMatchObject({ kind: "saved", bookId: 21, outcome: "bought" });
  });

  it("an owned copy leads over a wishlisted one", () => {
    const both = lookup({ owned: OWNED.owned, wishlisted: [{ id: 21 }] });
    expectStep(scanAndAnswer(both), "owned");
  });

  it("a wishlist save keeps the default shelf, and its body has the wishlist and no shelf", () => {
    let state = scanAndAnswer(lookup());
    state = flowReducer(state, { type: "save" });
    state = flowReducer(state, {
      type: "saved",
      book: { id: 30, title: "The Hobbit", shelf: null },
      outcome: "wishlist",
    });
    expect(state.lastShelf).toBeUndefined();
    expect(state.added).toBe(1);
    const proposal = proposalFromDraft({ ...draft(), title: "The Hobbit" });
    expect(bodyFromProposal(proposal, null, "unread", "wishlist")).toMatchObject({
      collection: "wishlist",
      shelf: null,
      status: "unread",
    });
    expect(bodyFromProposal(proposal, "A", "unread")).not.toHaveProperty("collection");
  });

  it("todayIso is the local calendar day", () => {
    expect(todayIso(new Date(2026, 9, 3, 23, 59))).toBe("2026-10-03");
  });

  it("already owned wins over found, then offers another copy", () => {
    let state = scanAndAnswer(OWNED);
    expect(expectStep(state, "owned").lookup.owned).toHaveLength(1);

    state = flowReducer(state, { type: "another-copy", proposal: proposalFromBook(book(), OWNED.draft) });
    const found = expectStep(state, "found");
    expect(found.proposal.origin).toBe("copy");
    expect(found.proposal.cover).toEqual({ kind: "copy", fromId: 7, coverUpdatedAt: "2026-03-04T08:00:00.000Z" });

    state = flowReducer(state, { type: "save" });
    state = flowReducer(state, { type: "saved", book: { id: 14, title: "The Hobbit", shelf: "Bedroom" } });
    expect(state.step.kind).toBe("ready");
    expect(state.added).toBe(1);
  });

  it("another copy with nothing to copy from opens the form with the ISBN", () => {
    const state = flowReducer(scanAndAnswer(OWNED), { type: "another-copy", proposal: null });
    const form = expectStep(state, "form");
    expect(form.reason).toBe("copy");
    expect(form.initial.isbn).toBe(HOBBIT);
  });

  it("a refused save of a scan that waited becomes the sheet of a book you have, and still ends that scan", () => {
    const state = run(
      "scan",
      { type: "open-queued", ...NOTHING_NEW, id: 4, isbn13: HOBBIT, lookup: lookup(), shelf: null },
      { type: "save" },
      { type: "refused", lookup: OWNED },
    );
    expect(expectStep(state, "owned").lookup.owned).toHaveLength(1);
    expect(state.queued?.id).toBe(4);
    expect(state.added).toBe(0);
  });

  it("lists the copies of one ISBN, the wishes apart", () => {
    const books = [book(), book({ id: 8, collection: "wishlist" }), book({ id: 9, isbn13: ISIDOR })];
    expect(lookupFromLibrary(HOBBIT, books, null)).toEqual({
      isbn13: HOBBIT,
      draft: null,
      tried: [],
      owned: [{ id: 7, shelf: "Living room · A3", createdAt: "2026-03-03T10:00:00.000Z" }],
      wishlisted: [{ id: 8 }],
    });
  });

  it("“Scan the next one” after already owned goes back to scanning", () => {
    const state = flowReducer(scanAndAnswer(OWNED), { type: "discard" });
    expect(state.step.kind).toBe("ready");
    expect(scannerPaused(state)).toBe(false);
    expect(state.added).toBe(0);
  });
});

describe("an answer the page already has", () => {
  it("shows at once, from the camera or typed, with no lookup step", () => {
    const scanned = run("scan", { type: "scanned", code: { kind: "isbn", isbn13: HOBBIT }, known: lookup() });
    expect(expectStep(scanned, "found").proposal.details.title).toBe("The Hobbit");
    const typed = run("isbn", { type: "submit-isbn", isbn13: HOBBIT, known: OWNED });
    expectStep(typed, "owned");
  });

  it("still waits for the owner: a result on the sheet ignores the camera", () => {
    const found = scanAndAnswer(lookup());
    expect(flowReducer(found, { type: "scanned", code: { kind: "isbn", isbn13: ISIDOR }, known: NOT_FOUND })).toBe(
      found,
    );
  });
});

describe("a barcode that isn't an ISBN", () => {
  const other: FlowEvent = { type: "scanned", code: { kind: "other", code: "2001234567890" } };

  it("says so, and can type the ISBN in the sheet", () => {
    let state = run("scan", other);
    expect(expectStep(state, "other").code).toBe("2001234567890");
    expect(scannerPaused(state)).toBe(true);

    state = flowReducer(state, { type: "type-isbn" });
    expect(state.mode).toBe("scan");
    expectStep(state, "typing");
    expect(scannerPaused(state)).toBe(true);

    state = flowReducer(state, { type: "submit-isbn", isbn13: HOBBIT });
    expect(expectStep(state, "looking").isbn13).toBe(HOBBIT);
  });

  it("adds by hand, keeping the code as the book's barcode", () => {
    const state = run("scan", other, { type: "by-hand" });
    const form = expectStep(state, "form");
    expect(form.reason).toBe("barcode");
    expect(form.base.details.barcode).toBe("2001234567890");
    expect(form.initial.isbn).toBe("");

    const read = readForm({ ...form.initial, title: "Caiet", shelf: null });
    if (!read.ok) throw new Error("form should read");
    expect(bodyFromForm(read.fields, form.base)).toMatchObject({
      title: "Caiet",
      barcode: "2001234567890",
      isbn13: null,
    });
  });

  it("by hand from the ISBN sheet keeps the code too", () => {
    const state = run("scan", other, { type: "type-isbn" }, { type: "by-hand" });
    expect(expectStep(state, "form").base.details.barcode).toBe("2001234567890");
  });
});

describe("discarding", () => {
  it.each<[string, FlowState]>([
    ["a lookup in flight", run("scan", scanIsbn(HOBBIT))],
    ["a found book", scanAndAnswer(lookup())],
    ["a miss", scanAndAnswer(NOT_FOUND)],
    ["a non-ISBN code", run("scan", { type: "scanned", code: { kind: "other", code: "x" } })],
    ["the ISBN sheet", run("scan", { type: "scanned", code: { kind: "other", code: "x" } }, { type: "type-isbn" })],
  ])("drops %s and scans again", (_name, state) => {
    const next = flowReducer(state, { type: "discard" });
    expect(next.step.kind).toBe("ready");
    expect(next.step.id).not.toBe(state.step.id);
    expect(scannerPaused(next)).toBe(false);
  });

  it("drops a failed lookup", () => {
    const looking = run("scan", scanIsbn(HOBBIT));
    const failed = flowReducer(looking, {
      type: "lookup-failed",
      id: looking.step.id,
      failure: { message: "x", network: true },
    });
    expect(flowReducer(failed, { type: "discard" }).step.kind).toBe("ready");
  });

  it("waits while a save is in flight", () => {
    const saving = flowReducer(scanAndAnswer(lookup()), { type: "save" });
    expect(flowReducer(saving, { type: "discard" })).toBe(saving);
  });

  it("drops a found book in Type ISBN, back to the empty field", () => {
    const state = flowReducer(scanAndAnswer(lookup(), "isbn"), { type: "discard" });
    expect(state.mode).toBe("isbn");
    expect(state.step.kind).toBe("ready");
  });
});

describe("lookup failures", () => {
  it("shows the failure, and retries under a new id", () => {
    let state = run("isbn", { type: "submit-isbn", isbn13: HOBBIT });
    const first = expectStep(state, "looking").id;
    state = flowReducer(state, { type: "lookup-failed", id: first, failure: { message: "offline", network: true } });
    expect(expectStep(state, "failed").failure).toEqual({ message: "offline", network: true });

    state = flowReducer(state, { type: "retry" });
    const again = expectStep(state, "looking");
    expect(again.isbn13).toBe(HOBBIT);
    expect(again.id).not.toBe(first);

    expect(flowReducer(state, { type: "looked-up", id: first, lookup: lookup() })).toBe(state);
    state = flowReducer(state, { type: "looked-up", id: again.id, lookup: lookup() });
    expect(state.step.kind).toBe("found");
  });

  it("drops an answer that comes after a discard", () => {
    const looking = run("scan", scanIsbn(HOBBIT));
    const discarded = flowReducer(looking, { type: "discard" });
    expect(flowReducer(discarded, { type: "looked-up", id: looking.step.id, lookup: lookup() })).toBe(discarded);
    expect(
      flowReducer(discarded, { type: "lookup-failed", id: looking.step.id, failure: { message: "x", network: false } }),
    ).toBe(discarded);
  });

  it("adds by hand after a failure, with the ISBN filled in", () => {
    const looking = run("scan", scanIsbn(ISIDOR));
    const failed = flowReducer(looking, {
      type: "lookup-failed",
      id: looking.step.id,
      failure: { message: "x", network: false },
    });
    const form = expectStep(flowReducer(failed, { type: "by-hand" }), "form");
    expect(form.reason).toBe("failed");
    expect(form.initial.isbn).toBe(ISIDOR);
  });

  it("looks a miss up again when a source errored", () => {
    const state = flowReducer(scanAndAnswer(NOT_FOUND), { type: "retry" });
    expect(expectStep(state, "looking").isbn13).toBe(ISIDOR);
  });
});

describe("the offline answer", () => {
  const answer: OfflineAnswer = {
    kind: "owned",
    copies: [{ isbn13: HOBBIT, title: "The Hobbit", shelf: "Living room · A2", collection: "owned" }],
    savedAt: "2026-10-22T10:00:00.000Z",
  };

  it("replaces a lookup that couldn't reach the server, and a late one is dropped", () => {
    const looking = run("scan", scanIsbn(HOBBIT));
    const id = expectStep(looking, "looking").id;
    const done = flowReducer(looking, { type: "answered-offline", id, answer });
    expect(expectStep(done, "offline")).toMatchObject({ isbn13: HOBBIT, answer });
    expect(currentIsbn(done.step)).toBe(HOBBIT);
    expect(flowReducer(done, { type: "answered-offline", id, answer })).toBe(done);
    expect(flowReducer(looking, { type: "answered-offline", id: id + 9, answer })).toBe(looking);
  });

  it("stands on a slow lookup without ending it, and the server's answer still wins", () => {
    const looking = run("scan", scanIsbn(HOBBIT));
    const id = expectStep(looking, "looking").id;
    const slow = flowReducer(looking, { type: "slow-lookup", id, answer });
    expect(slow.step).toEqual({ kind: "looking", id, isbn13: HOBBIT, slow: answer });
    expect(flowReducer(slow, { type: "looked-up", id, lookup: lookup() }).step.kind).toBe("found");
    expect(flowReducer(slow, { type: "answered-offline", id, answer }).step.kind).toBe("offline");
  });

  it("drops a copy's answer that comes for another lookup, or after the server's", () => {
    const looking = run("scan", scanIsbn(HOBBIT));
    const id = expectStep(looking, "looking").id;
    expect(flowReducer(looking, { type: "slow-lookup", id: id + 9, answer })).toBe(looking);
    const found = flowReducer(looking, { type: "looked-up", id, lookup: lookup() });
    expect(flowReducer(found, { type: "slow-lookup", id, answer })).toBe(found);
  });

  it("looks again on retry, and lets the same ISBN be submitted again", () => {
    const looking = run("isbn", { type: "submit-isbn", isbn13: HOBBIT });
    const done = flowReducer(looking, { type: "answered-offline", id: expectStep(looking, "looking").id, answer });
    expect(expectStep(flowReducer(done, { type: "retry" }), "looking").isbn13).toBe(HOBBIT);
    expect(expectStep(flowReducer(done, { type: "submit-isbn", isbn13: HOBBIT }), "looking").isbn13).toBe(HOBBIT);
  });

  it("is left by discard like any result", () => {
    const looking = run("scan", scanIsbn(HOBBIT));
    const done = flowReducer(looking, { type: "answered-offline", id: expectStep(looking, "looking").id, answer });
    expect(flowReducer(done, { type: "discard" }).step.kind).toBe("ready");
  });
});

describe("saving", () => {
  it("keeps the sheet and says why when a save fails, then saves on the second try", () => {
    let state = flowReducer(scanAndAnswer(lookup()), { type: "save" });
    const id = state.step.id;
    state = flowReducer(state, { type: "save-failed", failure: { message: "Not saved: offline", network: true } });
    const found = expectStep(state, "found");
    expect(found.id).toBe(id);
    expect(found.save).toEqual({ saving: false, failure: { message: "Not saved: offline", network: true } });
    expect(state.added).toBe(0);

    state = flowReducer(state, { type: "save" });
    expect(expectStep(state, "found").save).toEqual({ saving: true, failure: null });
    state = flowReducer(state, { type: "saved", book: { id: 15, title: "The Hobbit", shelf: null } });
    expect(state.added).toBe(1);
  });

  it("ignores a second save while one is in flight", () => {
    const saving = flowReducer(scanAndAnswer(lookup()), { type: "save" });
    expect(flowReducer(saving, { type: "save" })).toBe(saving);
  });

  it("counts a save that lands after the owner switched modes", () => {
    let state = flowReducer(scanAndAnswer(lookup()), { type: "save" });
    state = flowReducer(state, { type: "mode", mode: "manual" });
    const form = expectStep(state, "form");
    state = flowReducer(state, { type: "saved", book: { id: 16, title: "The Hobbit", shelf: null } });
    expect(state.added).toBe(1);
    expect(state.step).toBe(form);
  });

  it("reports a cover that didn't download without undoing the save", () => {
    let state = scanAndAnswer(lookup());
    state = flowReducer(flowReducer(state, { type: "save" }), {
      type: "saved",
      book: { id: 17, title: "The Hobbit", shelf: null },
    });
    state = flowReducer(state, { type: "cover-failed", book: { id: 17, title: "The Hobbit" } });
    expect(state.notice).toMatchObject({ kind: "cover-failed", bookId: 17 });
    expect(state.added).toBe(1);
    expect(state.step.kind).toBe("ready");
  });

  it("dismisses only the notice it was asked to", () => {
    let state = flowReducer(flowReducer(scanAndAnswer(lookup()), { type: "save" }), {
      type: "saved",
      book: { id: 18, title: "The Hobbit", shelf: null },
    });
    const notice = state.notice!;
    state = flowReducer(state, { type: "cover-failed", book: { id: 18, title: "The Hobbit" } });
    expect(flowReducer(state, { type: "dismiss-notice", id: notice.id })).toBe(state);
    expect(flowReducer(state, { type: "dismiss-notice", id: state.notice!.id }).notice).toBeNull();
  });
});

describe("Edit details", () => {
  it("opens the form with the draft and the chosen shelf and status, keeping the rest", () => {
    let state = flowReducer(scanAndAnswer(lookup()), { type: "edit", shelf: "Study · B1", status: "reading" });
    const form = expectStep(state, "form");
    expect(form.reason).toBe("edit");
    expect(form.initial).toMatchObject({
      title: "The Hobbit",
      author: "J. R. R. Tolkien",
      publisher: "Houghton Mifflin Harcourt",
      year: "2012",
      isbn: HOBBIT,
      shelf: "Study · B1",
      status: "reading",
    });
    expect(form.base.cover.kind).toBe("candidates");

    const read = readForm({ ...form.initial, title: "The Hobbit (75th anniversary)", shelf: "Study · B1" });
    if (!read.ok) throw new Error("form should read");
    expect(bodyFromForm(read.fields, form.base)).toEqual({
      title: "The Hobbit (75th anniversary)",
      subtitle: null,
      authors: ["J. R. R. Tolkien"],
      publisher: "Houghton Mifflin Harcourt",
      publishedYear: 2012,
      pages: 300,
      language: "en",
      description: null,
      subjects: ["Fantasy"],
      isbn13: HOBBIT,
      metadataSource: "openlibrary",
      shelf: "Study · B1",
      status: "reading",
    });

    state = flowReducer(state, { type: "save" });
    expect(expectStep(state, "form").save.saving).toBe(true);
  });

  it("shows the draft's subtitle in its field, and saves what the field says", () => {
    const state = flowReducer(scanAndAnswer(lookup({ draft: draft({ subtitle: "There and Back Again" }) })), {
      type: "edit",
      shelf: null,
      status: "unread",
    });
    const form = expectStep(state, "form");
    expect(form.initial.subtitle).toBe("There and Back Again");
    expect(form.base.details).not.toHaveProperty("subtitle");

    const body = (subtitle: string) => {
      const read = readForm({ ...form.initial, subtitle, shelf: null });
      if (!read.ok) throw new Error("form should read");
      return bodyFromForm(read.fields, form.base);
    };
    expect(body("There and Back Again, 75th edition").subtitle).toBe("There and Back Again, 75th edition");
    expect(body("  ").subtitle).toBeNull();
  });
});

describe("modes", () => {
  it("By hand rests on a blank form, and a save gives a fresh one", () => {
    let state = initialFlow("manual");
    const first = expectStep(state, "form");
    expect(first.reason).toBe("manual");
    expect(flowReducer(state, { type: "discard" })).toBe(state);

    state = flowReducer(flowReducer(state, { type: "save" }), {
      type: "saved",
      book: { id: 19, title: "Caiet", shelf: "Bedroom" },
    });
    const second = expectStep(state, "form");
    expect(second.reason).toBe("manual");
    expect(second.id).not.toBe(first.id);
    expect(state.added).toBe(1);
  });

  it("switching drops an unsaved result and pauses the scanner outside Scan", () => {
    let state = scanAndAnswer(lookup());
    state = flowReducer(state, { type: "mode", mode: "isbn" });
    expect(state.mode).toBe("isbn");
    expect(state.step.kind).toBe("ready");
    expect(scannerPaused(state)).toBe(true);
    expect(flowReducer(state, { type: "mode", mode: "isbn" })).toBe(state);
    state = flowReducer(state, { type: "mode", mode: "scan" });
    expect(scannerPaused(state)).toBe(false);
  });

  it("keeps the session count across modes and from a carried session", () => {
    const state = initialFlow("isbn", { added: 3, lastShelf: "Bedroom" });
    expect(flowReducer(state, { type: "mode", mode: "scan" })).toMatchObject({ added: 3, lastShelf: "Bedroom" });
  });

  it("Type ISBN: Enter on the ISBN already shown does nothing; a new one replaces it", () => {
    const found = scanAndAnswer(lookup(), "isbn");
    expect(currentIsbn(found.step)).toBe(HOBBIT);
    expect(flowReducer(found, { type: "submit-isbn", isbn13: HOBBIT })).toBe(found);
    const next = flowReducer(found, { type: "submit-isbn", isbn13: ISIDOR });
    expect(expectStep(next, "looking").isbn13).toBe(ISIDOR);
  });

  it("Scan mode takes a typed ISBN only from its ISBN sheet", () => {
    const state = initialFlow("scan");
    expect(flowReducer(state, { type: "submit-isbn", isbn13: HOBBIT })).toBe(state);
  });
});

describe("proposals", () => {
  it("maps a draft to create fields, never the draft's own keys", () => {
    const proposal = proposalFromDraft({ ...draft({ sources: ["openlibrary", "googlebooks"] }), title: "The Hobbit" });
    expect(proposal.details).not.toHaveProperty("coverCandidates");
    expect(proposal.details).not.toHaveProperty("sources");
    expect(proposal.details.metadataSource).toBe("openlibrary");
    expect(proposal.origin).toEqual(["openlibrary", "googlebooks"]);
    expect(bodyFromProposal(proposal, "Bedroom", "unread")).toMatchObject({
      title: "The Hobbit",
      shelf: "Bedroom",
      status: "unread",
    });
  });

  it("takes a Google-only draft's source and an absent cover", () => {
    const proposal = proposalFromDraft({ ...draft({ sources: ["googlebooks"], coverCandidates: [] }), title: "t" });
    expect(proposal.details.metadataSource).toBe("googlebooks");
    expect(proposal.cover).toEqual({ kind: "none" });
  });

  it("credits a library catalog as the book's metadata source", () => {
    const proposal = proposalFromDraft({
      ...draft({ sources: ["bcucluj"], coverCandidates: [] }),
      title: "Piramida roșie",
    });
    expect(proposal.details.metadataSource).toBe("bcucluj");
    expect(proposal.origin).toEqual(["bcucluj"]);
  });

  it("copies a saved book's facts but not the owner's own fields", () => {
    const proposal = proposalFromBook(book(), null);
    expect(proposal.details).toMatchObject({ title: "The Hobbit, or There and Back Again", isbn13: HOBBIT });
    for (const key of [
      "shelf",
      "status",
      "rating",
      "notes",
      "tags",
      "format",
      "condition",
      "authorSort",
      "id",
      "hasCover",
      "coverUpdatedAt",
    ]) {
      expect(proposal.details).not.toHaveProperty(key);
    }
  });

  it("takes the draft's cover for a copy whose first copy has none", () => {
    expect(proposalFromBook(book({ hasCover: false, coverUpdatedAt: null }), draft()).cover).toEqual({
      kind: "candidates",
      urls: ["https://covers.openlibrary.org/b/id/1-L.jpg"],
    });
    expect(proposalFromBook(book({ hasCover: false, coverUpdatedAt: null }), null).cover).toEqual({ kind: "none" });
  });

  it("builds another copy from the newest saved copy, else the draft, else nothing", () => {
    const two = lookup({
      owned: [
        { id: 7, shelf: "Living room · A3", createdAt: "2026-03-03T10:00:00.000Z" },
        { id: 9, shelf: "Bedroom", createdAt: "2026-05-01T10:00:00.000Z" },
      ],
    });
    expect(newestCopy(two.owned)?.id).toBe(9);
    expect(newestCopy([])).toBeNull();
    expect(copyProposal(two, [book({ id: 9, title: "Mine" })])?.details.title).toBe("Mine");
    const fromDraft = copyProposal(two, []);
    expect(fromDraft).toMatchObject({ origin: "copy", details: { title: "The Hobbit" } });
    expect(copyProposal(lookup({ ...two, draft: null }), [])).toBeNull();
  });
});

describe("the scan queue", () => {
  const absent: OfflineAnswer = { kind: "absent", savedAt: "2026-10-22T10:00:00.000Z" };

  function offlineAbsent(): FlowState {
    const looking = run("scan", scanIsbn(HOBBIT));
    return flowReducer(looking, { type: "answered-offline", id: expectStep(looking, "looking").id, answer: absent });
  }

  it("queues from the offline answer: the scanner is back and a notice says so, newer than the step", () => {
    const state = flowReducer(offlineAbsent(), { type: "queued", isbn13: HOBBIT, outcome: "queued" });
    expect(state.step.kind).toBe("ready");
    expect(state.notice).toMatchObject({ kind: "queued", isbn13: HOBBIT, outcome: "queued" });
    expect(state.notice!.id).toBeGreaterThan(state.step.id);
  });

  it("queues from a network failure too, but not from one the server gave", () => {
    const looking = run("scan", scanIsbn(HOBBIT));
    const id = expectStep(looking, "looking").id;
    const offline = flowReducer(looking, { type: "lookup-failed", id, failure: { message: "x", network: true } });
    expect(flowReducer(offline, { type: "queued", isbn13: HOBBIT, outcome: "queued" }).step.kind).toBe("ready");
    expect(flowReducer(offline, { type: "queued", isbn13: ISIDOR, outcome: "queued" }).step.kind).toBe("failed");
  });

  it("says a second scan is already waiting, and keeps the sheet when the device wouldn't store it", () => {
    const already = flowReducer(offlineAbsent(), { type: "queued", isbn13: HOBBIT, outcome: "already" });
    expect(already.notice).toMatchObject({ outcome: "already" });
    const failed = flowReducer(offlineAbsent(), { type: "queued", isbn13: HOBBIT, outcome: "failed" });
    expect(failed.step.kind).toBe("offline");
    expect(failed.notice).toMatchObject({ outcome: "failed" });
  });

  it("opens only from the ready scanner, and closes with discard", () => {
    const ready = run("scan");
    const queue = flowReducer(ready, { type: "show-queue" });
    expect(queue.step.kind).toBe("queue");
    expect(scannerPaused(queue)).toBe(true);
    expect(flowReducer(queue, { type: "discard" }).step.kind).toBe("ready");
    expect(flowReducer(offlineAbsent(), { type: "show-queue" }).step.kind).toBe("offline");
  });

  it("opens a found answer as the usual sheet, on the shelf it was queued with", () => {
    const queue = flowReducer(run("scan"), { type: "show-queue" });
    const state = flowReducer(queue, {
      type: "open-queued",
      ...NOTHING_NEW,
      id: 7,
      isbn13: HOBBIT,
      lookup: lookup(),
      shelf: "Study",
    });
    const found = expectStep(state, "found");
    expect(found.shelf).toBe("Study");
    expect(found.proposal.details.title).toBe("The Hobbit");
    expect(found.save.saving).toBe(false);
    expect(state.added).toBe(0);
  });

  it("opens a book no source knew as the by-hand form with the ISBN filled", () => {
    const queue = flowReducer(run("scan"), { type: "show-queue" });
    const state = flowReducer(queue, {
      type: "open-queued",
      ...NOTHING_NEW,
      id: 7,
      isbn13: ISIDOR,
      lookup: NOT_FOUND,
      shelf: null,
    });
    const form = expectStep(state, "form");
    expect(form.reason).toBe("not-found");
    expect(form.initial).toMatchObject({ isbn: ISIDOR, shelf: null });
  });

  it("opens a refused lookup as the by-hand form with the ISBN filled", () => {
    const queue = flowReducer(run("scan"), { type: "show-queue" });
    const form = expectStep(
      flowReducer(queue, { type: "open-queued", ...NOTHING_NEW, id: 7, isbn13: ISIDOR, lookup: null, shelf: "Study" }),
      "form",
    );
    expect(form.reason).toBe("failed");
    expect(form.initial).toMatchObject({ isbn: ISIDOR, shelf: "Study" });
  });

  it("opens an ISBN that is owned by now as the owned sheet", () => {
    const owned = lookup({
      owned: [{ id: 1, shelf: null, createdAt: "2026-10-01T00:00:00.000Z" }],
    });
    const queue = flowReducer(run("scan"), { type: "show-queue" });
    expect(
      flowReducer(queue, { type: "open-queued", ...NOTHING_NEW, id: 7, isbn13: HOBBIT, lookup: owned, shelf: null })
        .step.kind,
    ).toBe("owned");
  });
});

describe("a sheet that came from the queue", () => {
  function opened(): FlowState {
    const queue = flowReducer(run("scan"), { type: "show-queue" });
    return flowReducer(queue, {
      type: "open-queued",
      ...NOTHING_NEW,
      id: 7,
      isbn13: HOBBIT,
      lookup: lookup(),
      shelf: null,
    });
  }

  it("remembers the scan through a save in flight and through Edit details", () => {
    const state = opened();
    expect(state.queued?.id).toBe(7);
    expect(flowReducer(state, { type: "save" }).queued?.id).toBe(7);
    expect(
      flowReducer(flowReducer(state, { type: "edit", shelf: null, status: "unread" }), { type: "save" }).queued?.id,
    ).toBe(7);
  });

  it("lets the page see the scan at the save, which then clears it", () => {
    const saving = flowReducer(opened(), { type: "save" });
    expect(saving.queued?.id).toBe(7);
    const saved = flowReducer(saving, { type: "saved", book: { id: 1, title: "The Hobbit", shelf: null } });
    expect(saved.queued).toBeNull();
  });

  it("is still there when the owner discards, for the page to take the scan out", () => {
    const state = opened();
    expect(state.queued?.id).toBe(7);
    expect(flowReducer(state, { type: "discard" }).queued).toBeNull();
  });

  it("is forgotten by every other way out, so the scan stays queued", () => {
    expect(flowReducer(opened(), { type: "mode", mode: "isbn" }).queued).toBeNull();
    const typed = flowReducer(flowReducer(run("isbn"), { type: "show-queue" }), {
      type: "open-queued",
      ...NOTHING_NEW,
      id: 7,
      isbn13: HOBBIT,
      lookup: lookup(),
      shelf: null,
    });
    expect(typed.queued?.id).toBe(7);
    expect(flowReducer(typed, { type: "submit-isbn", isbn13: ISIDOR }).queued).toBeNull();
    const missed = flowReducer(flowReducer(run("scan"), { type: "show-queue" }), {
      type: "open-queued",
      ...NOTHING_NEW,
      id: 8,
      isbn13: ISIDOR,
      lookup: NOT_FOUND,
      shelf: null,
    });
    expect(missed.queued?.id).toBe(8);
    const again = flowReducer(missed, { type: "retry" });
    expect(flowReducer(again, { type: "mode", mode: "isbn" }).queued).toBeNull();
  });

  const lookedAgain = () => {
    const form = flowReducer(flowReducer(run("scan"), { type: "show-queue" }), {
      type: "open-queued",
      ...NOTHING_NEW,
      id: 8,
      isbn13: ISIDOR,
      lookup: NOT_FOUND,
      shelf: null,
    });
    return flowReducer(form, { type: "retry" });
  };
  const lookingId = (state: FlowState) => expectStep(state, "looking").id;

  it("is kept through “Look up again”, to end with the book it finds", () => {
    const looking = lookedAgain();
    expect(looking.queued?.id).toBe(8);
    expect(endsQueuedScan(looking.step)).toBe(false);
    const found = flowReducer(looking, { type: "looked-up", id: lookingId(looking), lookup: lookup() });
    expectStep(found, "found");
    expect(found.queued?.id).toBe(8);
    expect(endsQueuedScan(found.step)).toBe(true);
  });

  it("stays in the queue when the second lookup is offline and the owner scans the next one", () => {
    const looking = lookedAgain();
    const offline = flowReducer(looking, {
      type: "answered-offline",
      id: lookingId(looking),
      answer: { kind: "absent", savedAt: "2026-12-01T10:00:00.000Z" },
    });
    expectStep(offline, "offline");
    expect(offline.queued?.id).toBe(8);
    expect(endsQueuedScan(offline.step)).toBe(false);
  });

  it("is kept from a lookup that failed to the form filled in by hand", () => {
    const looking = lookedAgain();
    const failed = flowReducer(looking, {
      type: "lookup-failed",
      id: lookingId(looking),
      failure: { message: "The lookup didn’t work. Try again.", network: false },
    });
    expect(endsQueuedScan(failed.step)).toBe(false);
    const byHand = flowReducer(failed, { type: "by-hand" });
    expectStep(byHand, "form");
    expect(byHand.queued?.id).toBe(8);
  });
});

describe("a scan that is opened after its lookup", () => {
  const open = (extra: Partial<Extract<FlowEvent, { type: "open-queued" }>>): FlowState =>
    run("scan", {
      type: "open-queued",
      id: 7,
      isbn13: HOBBIT,
      lookup: lookup(),
      shelf: "Study",
      ...NOTHING_NEW,
      ...extra,
    });
  const wish = book({ id: 21, collection: "wishlist", shelf: null });
  const copyOnThePhone: OfflineAnswer = {
    kind: "owned",
    copies: [{ isbn13: HOBBIT, title: "The Hobbit", shelf: "Living room · A2", collection: "owned" }],
    savedAt: "2026-10-22T10:00:00.000Z",
  };

  it("says that you have the book when it was saved in between, and on which shelf", () => {
    const state = open({ books: [book()] });
    expect(expectStep(state, "owned").lookup.owned).toMatchObject([{ id: 7, shelf: "Living room · A3" }]);
    expect(endsQueuedScan(state.step)).toBe(true);
  });

  it("says that you wish for it when the wish was made in between", () => {
    const wished = expectStep(open({ books: [wish] }), "wishlisted");
    expect(wished.lookup.wishlisted).toEqual([{ id: 21 }]);
    expect(wished.shelf).toBe("Study");
  });

  it("says that you have a wish you bought in between", () => {
    const state = open({ lookup: WISHLISTED, books: [book({ id: 21 })] });
    expect(expectStep(state, "owned").lookup.wishlisted).toEqual([]);
  });

  it("says the same when the lookup was refused, and keeps the form for a book you don't have", () => {
    expect(open({ lookup: null, books: [book()] }).step.kind).toBe("owned");
    expect(expectStep(open({ lookup: null, books: [book({ isbn13: ISIDOR })] }), "form").reason).toBe("failed");
  });

  it("believes the answer over a book list from before the book was saved or bought", () => {
    expect(expectStep(open({ lookup: OWNED }), "owned").lookup.owned).toHaveLength(1);
    expect(open({ lookup: OWNED, books: [wish] }).step.kind).toBe("owned");
  });

  it("shows the phone's copy without a network, and leaving that sheet keeps the scan", () => {
    const state = open({ phone: copyOnThePhone });
    expect(expectStep(state, "offline").answer).toEqual(copyOnThePhone);
    expect(state.queued?.id).toBe(7);
    expect(endsQueuedScan(state.step)).toBe(false);
  });

  it("shows the book it found when the phone's copy doesn't have it, and the full sheet when the page does", () => {
    const absent: OfflineAnswer = { kind: "absent", savedAt: "2026-10-22T10:00:00.000Z" };
    expect(open({ phone: absent }).step.kind).toBe("found");
    expect(open({ phone: copyOnThePhone, books: [book()] }).step.kind).toBe("owned");
  });
});

describe("the shelf a scan was queued with", () => {
  const onStudy = (isbn13: string, answer: LookupResponse | null): FlowState =>
    run("scan", { type: "open-queued", id: 8, isbn13, lookup: answer, shelf: "Study", ...NOTHING_NEW });
  const lookedUpAgain = (answer: LookupResponse): FlowState => {
    const looking = flowReducer(onStudy(ISIDOR, NOT_FOUND), { type: "retry" });
    return flowReducer(looking, { type: "looked-up", id: expectStep(looking, "looking").id, lookup: answer });
  };

  it("is still picked for the book that “Look up again” finds", () => {
    expect(expectStep(lookedUpAgain(lookup()), "found").shelf).toBe("Study");
    expect(expectStep(lookedUpAgain(NOT_FOUND), "form").initial.shelf).toBe("Study");
    expect(expectStep(lookedUpAgain(WISHLISTED), "wishlisted").shelf).toBe("Study");
  });

  it("is still picked for another copy of a book you have", () => {
    const owned = lookedUpAgain(OWNED);
    const proposal = copyProposal(OWNED, [book()]);
    expect(expectStep(flowReducer(owned, { type: "another-copy", proposal }), "found").shelf).toBe("Study");
    const byHand = flowReducer(owned, { type: "another-copy", proposal: null });
    expect(expectStep(byHand, "form").initial.shelf).toBe("Study");
  });

  it("is still picked in the form after a second lookup that failed", () => {
    const looking = flowReducer(onStudy(ISIDOR, NOT_FOUND), { type: "retry" });
    const failed = flowReducer(looking, {
      type: "lookup-failed",
      id: expectStep(looking, "looking").id,
      failure: { message: "x", network: false },
    });
    expect(expectStep(flowReducer(failed, { type: "by-hand" }), "form").initial.shelf).toBe("Study");
  });

  it("is still picked when the save was refused because the book is a wish by now", () => {
    const saving = flowReducer(onStudy(HOBBIT, lookup()), { type: "save" });
    expect(expectStep(flowReducer(saving, { type: "refused", lookup: WISHLISTED }), "wishlisted").shelf).toBe("Study");
  });

  it("is not picked for the next book", () => {
    const next = run("isbn", {
      type: "open-queued",
      id: 8,
      isbn13: HOBBIT,
      lookup: lookup(),
      shelf: "Study",
      ...NOTHING_NEW,
    });
    const typed = flowReducer(next, { type: "submit-isbn", isbn13: ISIDOR, known: lookup({ isbn13: ISIDOR }) });
    expect(expectStep(typed, "found").shelf).toBeUndefined();
  });
});
