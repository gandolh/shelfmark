import type { Recommendation } from "@shelfmark/shared";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { pathFor, bookRoute } from "../router";
import { CloseTo, RecommendationReason } from "./CloseTo";

const render = (element: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(element);

const filled = (html: string) => html.match(/fill="currentColor"/g)?.length ?? 0;
const outlined = (html: string) => html.match(/fill="none"/g)?.length ?? 0;

const item = (over: Partial<Recommendation> = {}): Recommendation => ({
  key: "OL9104W",
  title: "Frații Jderi",
  authors: ["Mihail Sadoveanu"],
  year: 1935,
  language: "ro",
  coverUrl: null,
  isbn13: null,
  reasons: ["Close to “Baltagul”, rated 5."],
  closeTo: { bookId: 17, title: "Baltagul", rating: 5, collection: "owned" },
  source: "similar",
  openLibraryUrl: null,
  ...over,
});

describe("CloseTo", () => {
  it("shows the book's 160 px cover, its title as a link to it, and five stars filled to the rating", () => {
    const html = render(
      createElement(CloseTo, {
        closeTo: { bookId: 17, title: "Baltagul", rating: 5, collection: "owned" },
        sentence: "Close to “Baltagul”, rated 5.",
        copy: {
          authors: ["Mihail Sadoveanu"],
          language: "ro",
          hasCover: true,
          coverUpdatedAt: "2026-12-02T10:00:00.000Z",
        },
      }),
    );
    expect(html).toMatch(/<img[^>]*src="[^"]*\/api\/books\/17\/cover\?v=2026-12-02T10%3A00%3A00\.000Z&amp;w=160"/);
    expect(html).toMatch(/<img[^>]*width="28"/);
    expect(html).toContain(`href="${pathFor(bookRoute(17))}"`);
    expect(html).toContain(">Close to</span>");
    expect(html).toContain('<span aria-hidden="true">Baltagul</span>');
    expect(html).toContain('role="img" aria-label="Rated 5 out of 5"');
    expect([filled(html), outlined(html)]).toEqual([5, 0]);
  });

  it("names the link with the row's sentence, so a screen reader hears one sentence", () => {
    const html = render(
      createElement(CloseTo, {
        closeTo: { bookId: 6, title: "Moby-Dick", rating: 3, collection: "owned" },
        sentence: "Close to “Moby-Dick”, rated 3.",
        copy: undefined,
      }),
    );
    expect(html).toMatch(
      /<a [^>]*>(<span aria-hidden="true">Moby-Dick<\/span>)<span class="sr-only">Close to “Moby-Dick”, rated 3\.<\/span><\/a>/,
    );
    expect(html).toMatch(/<span aria-hidden="true" class="flex"><span role="img" aria-label="Rated 3 out of 5"/);
    expect([filled(html), outlined(html)]).toEqual([3, 2]);
  });

  it("draws the placeholder for a book with no cover or no longer in the library, and asks for no image", () => {
    const html = render(
      createElement(CloseTo, {
        closeTo: { bookId: 99, title: "Les Misérables", rating: null, collection: "wishlist" },
        sentence: "Close to “Les Misérables” on your wishlist.",
        copy: undefined,
      }),
    );
    expect(html).not.toContain("<img");
    expect(html).toContain(">L</span>");
    expect(html).toContain('href="' + pathFor(bookRoute(99)) + '"');
  });

  it("says the collection instead of stars for an unrated book", () => {
    const wished = render(
      createElement(CloseTo, {
        closeTo: { bookId: 3, title: "Les Misérables", rating: null, collection: "wishlist" },
        sentence: "Close to “Les Misérables” on your wishlist.",
        copy: { authors: ["Victor Hugo"], language: "fr", hasCover: false, coverUpdatedAt: null },
      }),
    );
    expect(wished).toContain(">on your wishlist</span>");
    expect(wished).not.toContain('role="img"');
    const owned = render(
      createElement(CloseTo, {
        closeTo: { bookId: 6, title: "Moby-Dick", rating: null, collection: "owned" },
        sentence: "Close to “Moby-Dick” in your library.",
        copy: undefined,
      }),
    );
    expect(owned).toContain(">in your library</span>");
  });
});

describe("RecommendationReason", () => {
  it("shows the strip when the row knows the book it is close to", () => {
    const html = render(createElement(RecommendationReason, { item: item(), copy: undefined }));
    expect(html).toContain('role="img" aria-label="Rated 5 out of 5"');
    expect(html).not.toContain('<p class="mt-1.5');
  });

  it("keeps the sentence for a row stored before close_to and for a From your AI row", () => {
    const older = render(createElement(RecommendationReason, { item: item({ closeTo: null }), copy: undefined }));
    expect(older).toBe('<p class="mt-1.5 text-meta leading-meta text-ink-2">Close to “Baltagul”, rated 5.</p>');
    const fromAi = render(
      createElement(RecommendationReason, {
        item: item({ source: "claude", closeTo: null, reasons: ["You loved Baltagul's Moldavia."] }),
        copy: undefined,
      }),
    );
    expect(fromAi).toContain(">You loved Baltagul&#x27;s Moldavia.</p>");
    expect(fromAi).not.toContain("<a ");
  });
});
