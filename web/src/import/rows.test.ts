import { ApiError } from "../api";
import { describe, expect, it, vi } from "vitest";
import type { BookCreate, LookupResponse } from "@shelfmark/shared";
import { toCsv } from "../export/csv";
import { cellOf } from "../export/fields";
import { COLUMNS } from "../library/columns";
import { book } from "../library/test-books";
import { columnsIn } from "../library/view";
import { parseCsv } from "./csv";
import { guessMapping, isUsable, parseDate, parsePrice, parseRating, parseStatus } from "./fields";
import {
  applyLookup,
  bodyFromRow,
  buildRows,
  flagRows,
  lookupTargets,
  otherDetails,
  runLookups,
  saveRows,
  tickedByDefault,
  type ImportRow,
} from "./rows";

const DUNE = "9780441172719";
const ULYSSES = "9780306406157";
const SOLENOID = "9789734647262";

function load(csv: string) {
  const table = parseCsv(csv);
  const { format, mapping } = guessMapping(table[0] ?? []);
  return { format, mapping, rows: buildRows(table, mapping) };
}

const GOODREADS = [
  "Book Id,Title,Author,Author l-f,Additional Authors,ISBN,ISBN13,My Rating,Publisher,Binding,Number of Pages,Year Published,Exclusive Shelf,Bookshelves,Private Notes",
  `1,"Dune (Dune, #1)",Frank Herbert,"Herbert, Frank","Brian Herbert, Kevin J. Anderson","=""0441172717""","=""${DUNE}""",5,Ace,Paperback,604,2005,read,"favorites, sf",from a friend`,
  `2,Solenoid,Mircea Cartarescu,,,"=""""","=""${SOLENOID}""",0,Humanitas,Hardcover,,2015,to-read,,`,
].join("\n");

describe("a Goodreads export", () => {
  const { format, mapping, rows } = load(GOODREADS);

  it("is recognised and needs no mapping step", () => {
    expect(format?.id).toBe("goodreads");
    expect(isUsable(mapping)).toBe(true);
  });

  it("maps its columns", () => {
    expect(rows[0]).toMatchObject({
      line: 2,
      title: "Dune (Dune, #1)",
      authors: ["Frank Herbert", "Brian Herbert", "Kevin J. Anderson"],
      isbn13: DUNE,
      details: {
        rating: 5,
        publisher: "Ace",
        format: "paperback",
        pages: 604,
        publishedYear: 2005,
        status: "read",
        tags: ["favorites", "sf"],
        notes: "from a friend",
      },
    });
    expect(rows[1]).toMatchObject({ isbn13: SOLENOID, details: { format: "hardcover", status: "unread" } });
    expect(rows[1]?.details.rating).toBeUndefined();
  });
});

describe("flags", () => {
  const { rows } = load(GOODREADS);
  const owned = [book({ isbn13: DUNE }), book({ isbn13: SOLENOID, collection: "wishlist" })];

  it("flags a book already owned and unticks it", () => {
    const flags = flagRows(rows, owned, "owned");
    expect(flags[0]).toEqual(["in-library"]);
    expect(flags[1]).toEqual([]);
    expect(tickedByDefault(flags[0] ?? [])).toBe(false);
    expect(tickedByDefault(flags[1] ?? [])).toBe(true);
  });

  it("counts the wishlist too when importing into it", () => {
    expect(flagRows(rows, owned, "wishlist")[1]).toEqual(["in-library"]);
  });

  it("flags a second row with the same ISBN, an invalid ISBN and a row with nothing", () => {
    const csv = `Title,ISBN\nA,${ULYSSES}\nB,${ULYSSES}\nC,9780306406158\n,\n,${DUNE}`;
    const flags = flagRows(load(csv).rows, [], "owned");
    expect(flags).toEqual([[], ["in-file"], ["invalid-isbn"], ["needs-lookup"]]);
  });
});

describe("a Libib file with only ISBNs", () => {
  const csv = `ean_isbn13\n${DUNE}\n${ULYSSES}\n`;
  const { rows } = load(csv);

  it("needs a lookup for every row, ticked", () => {
    const flags = flagRows(rows, [], "owned");
    expect(flags).toEqual([["needs-lookup"], ["needs-lookup"]]);
    expect(lookupTargets(rows, new Set([0, 1]))).toEqual([0, 1]);
    expect(lookupTargets(rows, new Set([1]))).toEqual([1]);
  });

  it("looks up one at a time, in order, and stops when told", async () => {
    let active = 0;
    let peak = 0;
    const order: string[] = [];
    const controller = new AbortController();
    const response = (isbn: string): LookupResponse => ({
      isbn13: isbn,
      draft: {
        isbn13: isbn,
        title: `T ${isbn}`,
        subtitle: null,
        authors: ["A"],
        publisher: "P",
        publishedYear: 2000,
        pages: null,
        language: null,
        description: null,
        subjects: [],
        coverCandidates: [],
        sources: ["openlibrary"],
      },
      tried: [],
      owned: [],
      wishlisted: [],
    });
    const lookup = async (isbn: string) => {
      active++;
      peak = Math.max(peak, active);
      order.push(isbn);
      await Promise.resolve();
      active--;
      controller.abort();
      return response(isbn);
    };
    const seen: number[] = [];
    const run = await runLookups(rows, [0, 1], lookup, controller.signal, (index) => seen.push(index));
    expect(order).toEqual([DUNE]);
    expect(peak).toBe(1);
    expect(seen).toEqual([0]);
    expect(run).toMatchObject({ done: 1, stoppedBy: "signal" });
  });

  it("marks a failed lookup and goes on, but ends the run when there is no network", async () => {
    const calls: string[] = [];
    const flaky = async (isbn: string): Promise<LookupResponse> => {
      calls.push(isbn);
      throw new ApiError(500, "internal", "boom");
    };
    const updated: ImportRow[] = [];
    const run = await runLookups(rows, [0, 1], flaky, new AbortController().signal, (_, row) => updated.push(row));
    expect(calls).toHaveLength(2);
    expect(updated.map((row) => row.lookup)).toEqual(["failed", "failed"]);
    expect(run.stoppedBy).toBeNull();

    const offline = vi.fn(async (): Promise<LookupResponse> => {
      throw new ApiError(0, "network", "offline");
    });
    const ended = await runLookups(rows, [0, 1], offline, new AbortController().signal, () => {});
    expect(offline).toHaveBeenCalledTimes(1);
    expect(ended.stoppedBy).toBe("error");
  });

  it("fills the row from the draft, or calls it not found", () => {
    const row = rows[0] as ImportRow;
    const found = applyLookup(row, {
      isbn13: DUNE,
      draft: {
        isbn13: DUNE,
        title: "Dune",
        subtitle: null,
        authors: ["Frank Herbert"],
        publisher: "Ace",
        publishedYear: 1965,
        pages: 412,
        language: "en",
        description: null,
        subjects: [],
        coverCandidates: [],
        sources: ["bcucluj"],
      },
      tried: [],
      owned: [],
      wishlisted: [],
    });
    expect(found).toMatchObject({
      title: "Dune",
      authors: ["Frank Herbert"],
      lookup: "found",
      source: "bcucluj",
      details: { publisher: "Ace", pages: 412 },
    });
    expect(applyLookup(row, { isbn13: DUNE, draft: null, tried: [], owned: [], wishlisted: [] }).lookup).toBe(
      "not_found",
    );
  });
});

describe("saving", () => {
  const { rows } = load(`Title,Author,Shelf,ISBN\nDune,Frank Herbert,Hall · A2,${DUNE}\nSolenoid,,,\n`);

  it("builds an owned body with its shelf and a wishlist body without one", () => {
    expect(bodyFromRow(rows[0] as ImportRow, "owned")).toEqual({
      title: "Dune",
      authors: ["Frank Herbert"],
      isbn13: DUNE,
      shelf: "Hall · A2",
      metadataSource: "import",
    });
    expect(bodyFromRow(rows[0] as ImportRow, "wishlist")).toMatchObject({ shelf: null, collection: "wishlist" });
  });

  it("saves one at a time and reports a failure without stopping", async () => {
    const create = vi.fn(async (body: { title: string }) => {
      if (body.title === "Dune") throw new ApiError(400, "validation", "title too long");
      return {};
    });
    const report = await saveRows(rows, "owned", create);
    expect(report).toEqual({ saved: 1, failed: [{ line: 2, title: "Dune", reason: "title too long" }], untried: 0 });
  });

  it("stops when signed out", async () => {
    const create = vi.fn(async () => {
      throw new ApiError(401, "signed_out", "Sign in again");
    });
    const report = await saveRows(rows, "owned", create);
    expect(create).toHaveBeenCalledTimes(1);
    expect(report.untried).toBe(1);
  });
});

describe("a Shelfmark export read back", () => {
  it("is recognised and every row is a duplicate of the library it came from", () => {
    const books = [
      book({
        title: "Solenoid",
        authors: ["Mircea Cărtărescu"],
        isbn13: SOLENOID,
        publishedYear: 2015,
        shelf: "Hall · A2",
        tags: ["ro", "novel"],
        status: "read",
        rating: 5,
        priceMinor: 4990,
        language: "ro",
        signed: true,
        notes: "=1+1",
      }),
      book({
        title: "Dune",
        authors: ["Frank Herbert", "Brian Herbert"],
        isbn13: DUNE,
        subjects: ["Fiction, general"],
        format: "paperback",
      }),
    ];
    const columns = columnsIn("owned", COLUMNS);
    const csv = toCsv(
      columns.map((c) => c.label),
      books.map((b) => columns.map((c) => cellOf(c, b, false))),
    );
    const { format, rows } = load(csv);
    expect(format?.id).toBe("shelfmark");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      title: "Solenoid",
      authors: ["Mircea Cărtărescu"],
      isbn13: SOLENOID,
      details: {
        publishedYear: 2015,
        shelf: "Hall · A2",
        tags: ["ro", "novel"],
        status: "read",
        rating: 5,
        priceMinor: 4990,
        language: "ro",
        signed: true,
        notes: "=1+1",
      },
    });
    expect(rows[1]).toMatchObject({
      authors: ["Frank Herbert", "Brian Herbert"],
      details: { subjects: ["Fiction, general"], format: "paperback" },
    });
    expect(flagRows(rows, books, "owned")).toEqual([["in-library"], ["in-library"]]);
  });
});

describe("a LibraryThing export", () => {
  it("flips Last, First and strips the ISBN's brackets", () => {
    const csv = `Book Id,Title,Primary Author,Secondary Author,ISBN,Date,Tags\n9,Dune,"Herbert, Frank","Herbert, Brian",[0441172717],2005,"sf, classic"`;
    const { format, rows } = load(csv);
    expect(format?.id).toBe("librarything");
    expect(rows[0]).toMatchObject({
      authors: ["Frank Herbert", "Brian Herbert"],
      isbn13: DUNE,
      details: { publishedYear: 2005, tags: ["sf", "classic"] },
    });
  });
});

describe("any other file", () => {
  it("gets a guess and, with no title or ISBN column, no way forward", () => {
    const { format, mapping } = guessMapping(["Name", "Writer", "Whatever"]);
    expect(format).toBeNull();
    expect(mapping).toEqual(["title", "authors", null]);
    expect(isUsable(guessMapping(["Foo", "Bar"]).mapping)).toBe(false);
  });
});

describe("cell values", () => {
  it("reads prices, dates, ratings and statuses", () => {
    expect(parsePrice("49.90")).toBe(4990);
    expect(parsePrice("49,9 RON")).toBe(4990);
    expect(parsePrice("1.234,50")).toBe(123450);
    expect(parsePrice("1,234")).toBe(123400);
    expect(parsePrice("free")).toBeUndefined();
    expect(parseDate("2020/01/05")).toBe("2020-01-05");
    expect(parseDate("2020-02-31")).toBeUndefined();
    expect(parseRating("0")).toBeUndefined();
    expect(parseRating("4.5")).toBe(5);
    expect(parseStatus("currently-reading")).toBe("reading");
    expect(parseStatus("to-read")).toBe("unread");
    expect(parseStatus("who knows")).toBeUndefined();
  });
});

describe("an import run a second time", () => {
  const titles = Array.from({ length: 300 }, (_, i) => `Volume ${i + 1}`);
  const { rows } = load(`Title,Author\n${titles.map((title) => `${title},Mihail Sadoveanu`).join("\n")}`);
  const answering502After = (limit: number, saved: ReturnType<typeof book>[]) => {
    let calls = 0;
    return async (body: BookCreate) => {
      calls++;
      if (calls > limit) throw new ApiError(502, "bad_response", "Bad gateway");
      saved.push(book({ title: body.title, authors: body.authors ?? [], isbn13: null }));
    };
  };

  it("stops at a server that answers 502 and, read again, gives each book once", async () => {
    const saved: ReturnType<typeof book>[] = [];
    const create = vi.fn(answering502After(100, saved));
    const first = await saveRows(rows, "owned", create);
    expect(create).toHaveBeenCalledTimes(101);
    expect(first).toMatchObject({ saved: 100, untried: 199 });
    expect(first.failed.map((row) => row.line)).toEqual([102]);

    const again = flagRows(rows, saved, "owned");
    const ticked = rows.filter((_, i) => tickedByDefault(again[i] ?? []));
    expect(ticked.map((row) => row.title)).toEqual(titles.slice(100));
    await saveRows(ticked, "owned", answering502After(300, saved));
    expect(saved.map((b) => b.title)).toEqual(titles);
  });

  it("matches a row without an ISBN by title and first author, past case, diacritics and spaces", () => {
    const csv = `Title,Author\nBALTAGUL ,mihail  sadoveanu\nAmintiri  din copilarie,Ion Creanga\nBaltagul,Ion Creanga\nPovești,\nPovești,Petre Ispirescu`;
    const books = [
      book({ title: "Baltagul", authors: ["Mihail Sadoveanu", "Somebody Else"], isbn13: DUNE }),
      book({ title: "Amintiri din copilărie", authors: ["Ion Creangă"], isbn13: null }),
      book({ title: "Povesti", authors: [], isbn13: null }),
    ];
    expect(flagRows(load(csv).rows, books, "owned")).toEqual([["in-library"], ["in-library"], [], ["in-library"], []]);
  });

  it("looks in the collections the ISBN rule looks in", () => {
    const wished = [book({ title: "Baltagul", authors: [], collection: "wishlist", isbn13: null })];
    const { rows: one } = load(`Title\nBaltagul`);
    expect(flagRows(one, wished, "owned")).toEqual([[]]);
    expect(flagRows(one, wished, "wishlist")).toEqual([["in-library"]]);
  });

  it("unticks a repeat in the file, and saves two books when it is ticked again", async () => {
    const { rows: two } = load(`Title,Author\nBaltagul,Mihail Sadoveanu\nbaltagul,Mihail Sadoveanu`);
    expect(flagRows(two, [], "owned")).toEqual([[], ["in-file"]]);
    const saved: ReturnType<typeof book>[] = [];
    await saveRows(two, "owned", answering502After(2, saved));
    expect(saved.map((b) => b.title)).toEqual(["Baltagul", "baltagul"]);
  });

  it("keeps two editions with different ISBNs as two books", () => {
    const { rows: editions } = load(`Title,Author,ISBN\nDune,Frank Herbert,${DUNE}\nDune,Frank Herbert,${ULYSSES}`);
    const owned = [book({ title: "Dune", authors: ["Frank Herbert"], isbn13: SOLENOID })];
    expect(flagRows(editions, owned, "owned")).toEqual([[], []]);
  });

  it("stops at a 429 as at a 502, and goes past a 400", async () => {
    const { rows: three } = load(`Title\nA\nB\nC`);
    const answering = (status: number) =>
      vi.fn(async () => {
        throw new ApiError(status, "bad_response", "no");
      });
    for (const status of [429, 500, 502]) {
      const create = answering(status);
      expect(await saveRows(three, "owned", create)).toMatchObject({ saved: 0, untried: 2 });
      expect(create).toHaveBeenCalledTimes(1);
    }
    expect((await saveRows(three, "owned", answering(400))).failed).toHaveLength(3);
  });
});

describe("a row that says something else than the saved book", () => {
  const saved = book({
    title: "Dune",
    authors: ["Frank Herbert", "Brian Herbert"],
    isbn13: DUNE,
    publisher: "Ace",
    publishedYear: 2005,
    pages: 604,
    shelf: "Study",
    status: "read",
    rating: 5,
    signed: true,
    acquiredOn: "2020-01-05",
    priceMinor: 4990,
    subjects: ["Fiction", "Deserts"],
    tags: ["sf", "Classic"],
  });
  const marks = (csv: string, books = [saved], collection: "owned" | "wishlist" = "owned") =>
    otherDetails(load(csv).rows, books, collection);

  it.each([
    [
      "the same details",
      `Title,Author,ISBN,Publisher,Shelf\nDune,Frank Herbert; Brian Herbert,${DUNE},Ace,Study`,
      false,
    ],
    ["spaces around the same text", `Title,ISBN,Publisher\n Dune ,${DUNE},  Ace `, false],
    ["an empty publisher", `Title,ISBN,Publisher\nDune,${DUNE},`, false],
    ["another publisher", `Title,ISBN,Publisher\nDune,${DUNE},Gollancz`, true],
    ["another shelf", `Title,ISBN,Shelf\nDune,${DUNE},Hall`, true],
    ["another status", `Title,ISBN,Status\nDune,${DUNE},to-read`, true],
    ["another rating", `Title,ISBN,Rating\nDune,${DUNE},4`, true],
    ["another title beside the same ISBN", `Title,ISBN\nDune Messiah,${DUNE}`, true],
    ["the title in other capitals", `Title,ISBN\nDUNE,${DUNE}`, true],
    ["one author less", `Title,Author,ISBN\nDune,Frank Herbert,${DUNE}`, true],
    ["only its ISBN", `Title,ISBN\n,${DUNE}`, false],
    [
      "the same numbers and date in another form",
      `Title,ISBN,Year,Pages,Price,Acquired on\nDune,${DUNE},2005,604,"49,9 RON",2020/01/05`,
      false,
    ],
    ["another price", `Title,ISBN,Price\nDune,${DUNE},49.91`, true],
    [
      "the same tags and subjects in another order",
      `Title,ISBN,Tags,Subjects\nDune,${DUNE},"classic, SF",Deserts; Fiction`,
      false,
    ],
    ["one tag more", `Title,ISBN,Tags\nDune,${DUNE},"sf, classic, gift"`, true],
    ["a subject in another case", `Title,ISBN,Subjects\nDune,${DUNE},fiction; Deserts`, true],
    ["the authors in another order", `Title,Author,ISBN\nDune,Brian Herbert; Frank Herbert,${DUNE}`, true],
    ["one subject instead of another", `Title,ISBN,Subjects\nDune,${DUNE},Fiction; Spice`, true],
  ])("with %s", (_name, csv, other) => {
    expect(marks(csv)).toEqual([other]);
  });

  it("is found by title and first author too, when the row has no ISBN", () => {
    const csv = `Title,Author,Year\nDune,Frank Herbert; Brian Herbert,2005\nDune,Frank Herbert; Brian Herbert,1965`;
    expect(marks(csv)).toEqual([false, true]);
  });

  it("isn't a row that matches no book, whatever it says", () => {
    expect(marks(`Title,Author,Publisher\nDune Messiah,Frank Herbert,Gollancz\nDune,Somebody Else,Gollancz`)).toEqual([
      false,
      false,
    ]);
  });

  it("isn't one that says what any of several copies says", () => {
    const copies = [saved, { ...saved, id: 900, shelf: "Hall" }];
    expect(marks(`Title,ISBN,Shelf\nDune,${DUNE},Study\nDune,${DUNE},Hall\nDune,${DUNE},Attic`, copies)).toEqual([
      false,
      false,
      true,
    ]);
  });

  it("isn't judged by the shelf when the row goes to the wishlist, which keeps none", () => {
    const wished = [book({ title: "Dune", isbn13: DUNE, collection: "wishlist" })];
    expect(marks(`Title,ISBN,Shelf\nDune,${DUNE},Hall`, wished, "wishlist")).toEqual([false]);
  });

  it("isn't found in a file that was just exported", () => {
    const books = [saved, book({ title: "Emma", authors: ["Jane Austen"], notes: "=1+1", language: "en" })];
    const columns = columnsIn("owned", COLUMNS);
    const csv = toCsv(
      columns.map((column) => column.label),
      books.map((each) => columns.map((column) => cellOf(column, each, false))),
    );
    expect(marks(csv, books)).toEqual([false, false]);
  });
});
