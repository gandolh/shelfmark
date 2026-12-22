import { readFileSync } from "node:fs";
import { FRENCH_MAX, importJobSchema, recommendationImportSchema } from "@shelfmark/shared";
import { afterEach, describe, expect, it } from "vitest";
import { openDb, type Db } from "../../db/open.js";
import { fakeFetch, json } from "../../testing/fakeFetch.js";
import { serialize } from "../../testing/serialize.js";
import { createQueue, type Clock } from "../lookup/index.js";
import { createCatalogCache } from "./cache.js";
import { dropReason, mergeEditions, type Candidate, type Known } from "./dedup.js";
import { createImportJob } from "./job.js";
import { surname, titleKey } from "./keys.js";
import { createCatalog, matchPick, readWorks } from "./openlibrary.js";
import { cachedWorkKey, createRecommendationStore } from "./store.js";

const fixture = (name: string): unknown =>
  JSON.parse(readFileSync(new URL(`fixtures/${name}.json`, import.meta.url), "utf8"));

const opened: Db[] = [];
afterEach(() => {
  for (const db of opened.splice(0)) db.close();
});
function open(): Db {
  const db = openDb(":memory:");
  opened.push(db);
  return db;
}

const instant: Clock = { now: () => 0, sleep: async () => undefined };
const none: Known = {
  isbns: new Set(),
  workKeys: new Set(),
  titleKeys: new Set(),
  dismissedWorks: new Set(),
  dismissedTitles: new Set(),
};
const lotr: Candidate = {
  workKey: "OL27448W",
  title: "The Lord of the Rings",
  authors: ["J. R. R. Tolkien"],
  isbns: ["9780618640157"],
};

function insertBook(db: Db, title: string, authors: string[], isbn13: string | null, collection = "owned") {
  db.prepare(
    "INSERT INTO books (title, authors, isbn13, collection, created_at, updated_at) VALUES (?, ?, ?, ?, 'now', 'now')",
  ).run(title, JSON.stringify(authors), isbn13, collection);
}

describe("title key", () => {
  it("folds case and diacritics, cuts the subtitle and a leading article, appends the surname", () => {
    expect(titleKey("The Hobbit: There and Back Again", ["J. R. R. Tolkien"])).toBe("hobbit|tolkien");
    expect(titleKey("Orbitor", ["Mircea Cărtărescu"])).toBe(titleKey("ORBITOR!", ["Cărtărescu, Mircea"]));
    expect(surname("Cărtărescu, Mircea")).toBe("cartarescu");
  });
});

describe("dropReason", () => {
  it("drops a candidate sharing an edition ISBN with a book", () => {
    expect(dropReason(lotr, { ...none, isbns: new Set(["9780618640157"]) })).toBe("isbn");
  });
  it("drops a translation with the same work key", () => {
    const romanian = { ...lotr, title: "Stăpânul inelelor", isbns: [] };
    expect(dropReason(romanian, { ...none, workKeys: new Set(["OL27448W"]) })).toBe("work");
  });
  it("drops a same-title, same-author book with no ISBN", () => {
    const bare = { workKey: null, title: "the lord of the rings", authors: ["Tolkien, J. R. R."], isbns: [] };
    expect(
      dropReason(bare, { ...none, titleKeys: new Set([titleKey("The Lord of the Rings", ["J. R. R. Tolkien"])]) }),
    ).toBe("title");
  });
  it("drops a dismissed work and a dismissed title", () => {
    expect(dropReason(lotr, { ...none, dismissedWorks: new Set(["OL27448W"]) })).toBe("dismissed");
    expect(
      dropReason(
        { ...lotr, workKey: null },
        { ...none, dismissedTitles: new Set([titleKey(lotr.title, lotr.authors)]) },
      ),
    ).toBe("dismissed");
  });
  it("keeps a book the library knows nothing of", () => {
    expect(dropReason(lotr, none)).toBeNull();
  });
  it("merges editions of one work into one candidate", () => {
    const merged = mergeEditions([lotr, { ...lotr, isbns: ["9786069135624"] }]);
    expect(merged).toHaveLength(1);
    expect(merged[0]?.isbns).toEqual(["9780618640157", "9786069135624"]);
  });
});

describe("Open Library mapping", () => {
  it("reads works, keeps only ISBN-13s, maps the language and drops a document with no work key", () => {
    const works = readWorks(fixture("search-lotr"));
    expect(works).toHaveLength(1);
    expect(works[0]).toMatchObject({ workKey: "OL27448W", year: 1954, language: "en" });
    expect(works[0]?.isbns).toEqual(["9780618640157", "9786069135624"]);
    expect(works[0]?.coverUrl).toBe("https://covers.openlibrary.org/b/id/9255566-M.jpg");
  });
  it("matches a pick only when title and author agree", () => {
    const works = readWorks(fixture("search-lotr"));
    expect(matchPick({ title: "Lord of the Rings", authors: ["Tolkien"] }, works)?.workKey).toBe("OL27448W");
    expect(matchPick({ title: "A Book Nobody Wrote", authors: ["Tolkien"] }, works)).toBeNull();
  });
});

describe("import schema", () => {
  it("accepts the documented shape and refuses the rest with a readable path", () => {
    expect(recommendationImportSchema.safeParse([{ title: "X", authors: ["Y"], reason: "Because" }]).success).toBe(
      true,
    );
    const bad = recommendationImportSchema.safeParse([{ title: "X", authors: "Y", reason: "" }]);
    expect(bad.success).toBe(false);
  });
});

describe("store", () => {
  it("reads the work key out of a cached Open Library edition record", () => {
    const cached = JSON.stringify({
      data: {},
      details: { "ISBN:9780618640157": { details: { works: [{ key: "/works/OL27448W" }] } } },
    });
    expect(cachedWorkKey(cached)).toBe("OL27448W");
    expect(cachedWorkKey("{}")).toBeNull();
  });

  it("never lists a book in either collection, and never a dismissed one", () => {
    const db = open();
    const store = createRecommendationStore(db);
    const pick = (key: string, title: string, isbn: string) => ({
      key,
      workKey: key,
      title,
      authors: ["A. Writer"],
      year: 2000,
      language: "en",
      coverUrl: null,
      isbns: [isbn],
      reasons: ["r"],
      source: "claude" as const,
      score: 0,
    });
    store.append([
      pick("OL1W", "Owned One", "9780000000002"),
      pick("OL2W", "Wished Two", "9780000000019"),
      pick("OL3W", "Free Three", "9780000000026"),
      pick("OL4W", "Nope Four", "9780000000033"),
    ]);
    insertBook(db, "Owned One", ["A. Writer"], "9780000000002");
    insertBook(db, "Wished Two", ["A. Writer"], null, "wishlist");
    expect(store.dismiss("OL4W")).toBe(true);
    expect(store.dismiss("OL4W")).toBe(false);
    expect(store.list(30).map((r) => r.key)).toEqual(["OL3W"]);
    const clash = db
      .prepare(
        `SELECT r.key FROM recommendations r JOIN books b ON b.isbn13 = r.isbn13 OR lower(b.title) = lower(r.title)`,
      )
      .all();
    expect(clash.map((c) => (c as { key: string }).key).sort()).toEqual(["OL1W", "OL2W"]);
  });

  it("hides a work looked up under another edition only while a book in the library has that ISBN", () => {
    const db = open();
    const store = createRecommendationStore(db);
    store.append([
      {
        key: "OL27448W",
        workKey: "OL27448W",
        title: "The Lord of the Rings",
        authors: ["J. R. R. Tolkien"],
        year: 1954,
        language: "en",
        coverUrl: null,
        isbns: ["9780618640157"],
        reasons: ["r"],
        source: "claude",
        score: 0,
      },
    ]);
    db.prepare(
      "INSERT INTO lookup_cache (isbn13, source, outcome, response, fetched_at) VALUES (?, 'openlibrary', 'found', ?, 'now')",
    ).run(
      "9786069135624",
      JSON.stringify({ details: { "ISBN:9786069135624": { details: { works: [{ key: "/works/OL27448W" }] } } } }),
    );
    const listed = () => store.list(30).map((r) => r.title);

    expect(listed()).toEqual(["The Lord of the Rings"]);
    insertBook(db, "Stăpânul inelelor", ["Somebody"], "9786069135624");
    expect(listed()).toEqual([]);
    db.prepare("DELETE FROM books WHERE isbn13 = ?").run("9786069135624");
    expect(listed()).toEqual(["The Lord of the Rings"]);
  });

  const stored = (key: string, title: string, language: string | null, source: "claude" | "similar", score = 0) => ({
    key,
    workKey: key,
    title,
    authors: [`Writer ${key}`],
    year: null,
    language,
    coverUrl: null,
    isbns: [],
    reasons: ["r"],
    source,
    score,
  });

  it("hides a stored row outside Romanian, English and French, and lists at most three French after the rest", () => {
    const store = createRecommendationStore(open());
    store.append([
      stored("OL1W", "Le Petit Prince", "fr", "claude"),
      stored("OL2W", "Der Process", "de", "claude"),
      stored("OL3W", "Cien años de soledad", "es", "claude"),
      stored("OL4W", "Il nome della rosa", "it", "claude"),
      stored("OL5W", "Typee", "en", "claude"),
      stored("OL6W", "Madame Bovary", "fr", "claude"),
      stored("OL7W", "Мастер и Маргарита", "ru", "claude"),
      stored("OL8W", "Baltagul", "ro", "claude"),
      stored("OL9W", "Candide", "fr", "claude"),
      stored("OL10W", "Omoo", null, "claude"),
      stored("OL11W", "Война и мир", null, "claude"),
      stored("OL12W", "Germinal", "fr", "claude"),
    ]);
    expect(store.list(30).map((r) => r.title)).toEqual([
      "Typee",
      "Baltagul",
      "Omoo",
      "Le Petit Prince",
      "Madame Bovary",
      "Candide",
    ]);
  });

  it("lists a high-scoring French Similar row after the others, and none when the others fill the source", () => {
    const store = createRecommendationStore(open());
    store.replaceSource("similar", [
      stored("OL1W", "Germinal", "fr", "similar", 0.9),
      stored("OL2W", "Typee", "en", "similar", 0.5),
      stored("OL3W", "Baltagul", "ro", "similar", 0.4),
    ]);
    expect(store.list(30).map((r) => r.title)).toEqual(["Typee", "Baltagul", "Germinal"]);
    expect(store.list(2).map((r) => r.title)).toEqual(["Typee", "Baltagul"]);
  });
});

describe("import job", () => {
  const picks = [
    { title: "The Lord of the Rings", authors: ["J. R. R. Tolkien"], reason: "You read fantasy." },
    { title: "A Made-Up Novel", authors: ["Nobody"], isbn13: "9781111111113", reason: "Invented." },
  ];

  function setup() {
    const db = open();
    const fetch = fakeFetch((url) => {
      if (url.pathname !== "/search.json") return undefined;
      if (url.searchParams.get("isbn")) return json({ numFound: 0, docs: [] });
      return json(
        fixture(url.searchParams.get("title") === "The Lord of the Rings" ? "search-lotr" : "search-invented"),
      );
    });
    const catalog = createCatalog(createCatalogCache(db), { fetch, queue: createQueue(0, instant) });
    const store = createRecommendationStore(db);
    return { db, fetch, store, job: createImportJob(catalog, store) };
  }

  it("shows a found pick, lists an invented one as not found and never shows it", async () => {
    const { store, job, fetch } = setup();
    job.start(picks);
    await job.settled();
    expect(job.state()).toMatchObject({ state: "done", total: 2, checked: 2, added: 1, dropped: 0 });
    expect(job.state().notFound).toEqual([{ title: "A Made-Up Novel", authors: ["Nobody"] }]);
    expect(store.list(30).map((r) => r.title)).toEqual(["The Lord of the Rings"]);
    expect(store.list(30)[0]?.reasons).toEqual(["You read fantasy."]);
    expect(fetch.calls.every((c) => c.headers.get("user-agent")?.startsWith("Shelfmark/"))).toBe(true);
  });

  it("drops a pick the library already has, a wishlist book and a dismissed one, and says how many", async () => {
    const { db, store, job } = setup();
    insertBook(db, "Stăpânul inelelor", ["J. R. R. Tolkien"], "9786069135624", "wishlist");
    job.start(picks);
    await job.settled();
    expect(job.state()).toMatchObject({ added: 0, dropped: 1 });
    expect(store.list(30)).toEqual([]);
  });

  it("keeps a dismissed pick away when the same JSON is imported again, and asks nothing the second time", async () => {
    const { store, job, fetch } = setup();
    job.start(picks);
    await job.settled();
    store.dismiss("OL27448W");
    const asked = fetch.calls.length;
    job.start(picks);
    await job.settled();
    expect(store.list(30)).toEqual([]);
    expect(fetch.calls.length).toBe(asked);
  });
});

describe("import job when Open Library fails on a pick", () => {
  it("lists that pick as unchecked, not as not found, and saves the found one", async () => {
    const db = open();
    const fetch = fakeFetch((url) => {
      if (url.pathname !== "/search.json") return undefined;
      if (url.searchParams.get("isbn")) return json({ numFound: 0, docs: [] });
      const title = url.searchParams.get("title");
      if (title === "Unreachable") return json({}, 503);
      return json(fixture(title === "The Lord of the Rings" ? "search-lotr" : "search-invented"));
    });
    const catalog = createCatalog(createCatalogCache(db), { fetch, queue: createQueue(0, instant) });
    const store = createRecommendationStore(db);
    const job = createImportJob(catalog, store);

    job.start([
      { title: "The Lord of the Rings", authors: ["J. R. R. Tolkien"], reason: "You read fantasy." },
      { title: "A Made-Up Novel", authors: ["Nobody"], reason: "Invented." },
      { title: "Unreachable", authors: ["Somebody"], reason: "Nobody could ask." },
    ]);
    await job.settled();

    expect(job.state()).toMatchObject({ state: "done", total: 3, checked: 3, added: 1, dropped: 0 });
    expect(job.state().notFound).toEqual([{ title: "A Made-Up Novel", authors: ["Nobody"] }]);
    expect(job.state().unchecked).toEqual([{ title: "Unreachable", authors: ["Somebody"] }]);
    expect(store.list(30).map((r) => r.title)).toEqual(["The Lord of the Rings"]);
    expect(serialize(importJobSchema, job.state())).toBe(JSON.stringify(job.state()));
  });
});

describe("import job languages", () => {
  const pick = (title: string, author: string) => ({ title, authors: [author], reason: "Because." });

  function setup() {
    const db = open();
    const fetch = fakeFetch((url) => {
      if (url.pathname !== "/search.json") return undefined;
      if (url.searchParams.get("isbn")) return json({ numFound: 0, docs: [] });
      return json(fixture("search-languages"));
    });
    const catalog = createCatalog(createCatalogCache(db), { fetch, queue: createQueue(0, instant) });
    const store = createRecommendationStore(db);
    const storedTitles = () =>
      db
        .prepare<[], { title: string }>("SELECT title FROM recommendations ORDER BY rowid")
        .all()
        .map((row) => row.title);
    return { store, storedTitles, job: createImportJob(catalog, store) };
  }

  it("drops a pick whose matched work is German or Spanish and counts it as dropped", async () => {
    const { store, storedTitles, job } = setup();
    job.start([
      pick("Der Process", "Franz Kafka"),
      pick("Cien años de soledad", "Gabriel García Márquez"),
      pick("Typee", "Herman Melville"),
    ]);
    await job.settled();
    expect(job.state()).toMatchObject({ state: "done", total: 3, checked: 3, notFound: [], added: 1, dropped: 2 });
    expect(store.list(30).map((r) => r.title)).toEqual(["Typee"]);
    expect(storedTitles()).toEqual(["Typee"]);
  });

  it("keeps Claude's order, moves French picks after the others, keeps three and counts the rest", async () => {
    const { store, storedTitles, job } = setup();
    job.start([
      pick("Notre-Dame de Paris", "Victor Hugo"),
      pick("Typee", "Herman Melville"),
      pick("Madame Bovary", "Gustave Flaubert"),
      pick("Le Comte de Monte-Cristo", "Alexandre Dumas"),
      pick("Frații Jderi", "Mihail Sadoveanu"),
      pick("Le Rouge et le Noir", "Stendhal"),
    ]);
    await job.settled();
    expect(job.state()).toMatchObject({ added: 5, dropped: 1 });
    const titles = ["Typee", "Frații Jderi", "Notre-Dame de Paris", "Madame Bovary", "Le Comte de Monte-Cristo"];
    expect(store.list(30).map((r) => r.title)).toEqual(titles);
    expect(store.list(30).filter((r) => r.language === "fr")).toHaveLength(FRENCH_MAX);
    expect(storedTitles()).toEqual(titles);

    job.start([pick("Le Rouge et le Noir", "Stendhal")]);
    await job.settled();
    expect(job.state()).toMatchObject({ added: 0, dropped: 1 });
    expect(store.list(30).map((r) => r.title)).toEqual(titles);
  });
});
