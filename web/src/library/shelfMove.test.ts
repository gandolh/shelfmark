import { describe, expect, it } from "vitest";
import { moveTitle, shelfMove, shelfOptions } from "./shelfMove";
import { book } from "./test-books";

const shelves = [
  { name: "Hall", count: 3 },
  { name: "Living room · A2", count: 8 },
];

describe("shelfOptions", () => {
  it("lists every shelf with its count when nothing is typed", () => {
    expect(shelfOptions(shelves, "").map((o) => [o.shelf, o.count])).toEqual([
      ["Hall", 3],
      ["Living room · A2", 8],
    ]);
  });

  it("filters by the typed text and offers the typed name as a new shelf", () => {
    const options = shelfOptions(shelves, "attic");
    expect(options).toEqual([{ shelf: "attic", label: "Move to “attic”", count: null }]);
  });

  it("lands a case-different name on the existing shelf", () => {
    const options = shelfOptions(shelves, "hall");
    expect(options).toEqual([{ shelf: "Hall", label: "Hall", count: 3 }]);
  });

  it("offers an existing shelf's full name once, with the typed text matched to it", () => {
    expect(shelfOptions(shelves, "living room · a2").map((o) => o.shelf)).toEqual(["Living room · A2"]);
  });

  it("normalises a typed new name", () => {
    expect(shelfOptions(shelves, "  Hall - top  ").at(-1)).toEqual({
      shelf: "Hall · top",
      label: "Move to “Hall · top”",
      count: null,
    });
  });
});

describe("shelfMove", () => {
  const a = book({ id: 1, title: "A" });
  const b = book({ id: 2, title: "B" });
  const w = book({ id: 3, title: "W", collection: "wishlist" });

  it("moves only the row when it is not ticked", () => {
    const move = shelfMove(a, false, [b, w]);
    expect(move.targets).toEqual([a]);
    expect(moveTitle(a, move)).toBe("Move “A” to…");
  });

  it("takes every ticked book when the row is ticked and counts the wishlist books left out", () => {
    const move = shelfMove(a, true, [a, b, w]);
    expect(move.targets).toEqual([a, b, w]);
    expect([move.owned, move.wishlist]).toEqual([2, 1]);
    expect(moveTitle(a, move)).toBe("Move 3 selected books to…");
  });
});
