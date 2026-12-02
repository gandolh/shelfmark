import { describe, expect, it } from "vitest";
import { COLUMNS, columnById } from "./columns";
import { FILTERABLE, SORTABLE } from "./FilterPanel";
import { activeFilters, applyFilters, describeFilter, type Filters } from "./filters";
import { book } from "./test-books";
import { columnsIn } from "./view";

describe("the filter list", () => {
  it("offers these twelve columns, in this order", () => {
    expect(FILTERABLE).toEqual([
      "shelf",
      "status",
      "authors",
      "language",
      "year",
      "tags",
      "rating",
      "publisher",
      "format",
      "condition",
      "signed",
      "added",
    ]);
  });

  it("names only columns that exist", () => {
    const ids = new Set(COLUMNS.map((column) => column.id));
    expect(FILTERABLE.every((id) => ids.has(id))).toBe(true);
  });

  it("leaves out what Wishlist books never have", () => {
    const wishlist = columnsIn("wishlist", FILTERABLE.map(columnById)).map((column) => column.id);
    expect(wishlist).not.toContain("shelf");
    expect(wishlist).not.toContain("condition");
    expect(wishlist).toContain("status");
  });

  it("keeps every column the sort list offered before", () => {
    const before = [
      "shelf",
      "status",
      "authors",
      "publisher",
      "year",
      "tags",
      "language",
      "added",
      "book",
      "subtitle",
      "series",
      "seriesNumber",
      "isbn",
      "barcode",
      "pages",
      "format",
      "condition",
      "signed",
      "rating",
      "notes",
      "description",
      "subjects",
      "acquiredOn",
      "acquiredFrom",
      "price",
      "currency",
      "cover",
      "source",
      "changed",
    ];
    expect(SORTABLE.map((column) => column.id).sort()).toEqual([...before].sort());
  });
});

describe("a filter on a column the list dropped", () => {
  const books = [book({ title: "Solenoid", notes: "Semnată" }), book({ title: "The Road" })];
  const filters: Filters = { notes: { kind: "text", op: "contains", text: "semnata" } };

  it("still shows as a chip and still filters", () => {
    expect(FILTERABLE).not.toContain("notes");
    const chips = activeFilters(filters);
    expect(chips).toHaveLength(1);
    const [column, filter] = chips[0]!;
    expect(column.id).toBe("notes");
    expect(describeFilter(column, filter)).toContain("semnata");
    expect(applyFilters(books, filters).map((b) => b.title)).toEqual(["Solenoid"]);
  });
});
