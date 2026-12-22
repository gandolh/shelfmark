import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "../api";
import { WishlistPage } from "./WishlistPage";

// A server render can't subscribe to the store, so the store's answer is given here.
vi.mock("../books/store", () => ({
  useBooks: () => ({
    books: [],
    status: "error",
    error: new ApiError(0, "network", "No answer from the server."),
    refresh: () => Promise.resolve(),
  }),
}));
vi.mock("./Recommendations", () => ({ Recommendations: () => null }));
vi.mock("./useRecommendations", () => ({ useRecommendations: () => null }));

describe("WishlistPage after a failed first load", () => {
  it("says the books didn't load and offers to try again, not that the wishlist is empty", () => {
    const html = renderToStaticMarkup(createElement(WishlistPage));
    expect(html).toContain("Your books didn’t load");
    expect(html).toContain("No answer from the server.");
    expect(html).toContain("Try again");
    expect(html).not.toContain("Your wishlist is empty");
  });
});
