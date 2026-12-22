import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "../api";
import { StatsPage } from "./StatsPage";

// A server render can't subscribe to the store, so the store's answer is given here.
vi.mock("../books/store", () => ({
  useBooks: () => ({
    books: [],
    status: "error",
    error: new ApiError(0, "network", "No answer from the server."),
    refresh: () => Promise.resolve(),
  }),
}));

describe("StatsPage after a failed first load", () => {
  it("says the books didn't load and offers to try again, not that there are no owned books", () => {
    const html = renderToStaticMarkup(createElement(StatsPage));
    expect(html).toContain("Your books didn’t load");
    expect(html).toContain("No answer from the server.");
    expect(html).toContain("Try again");
    expect(html).not.toContain("No owned books yet");
  });
});
