import type { Book, CloseTo as CloseToBook, Recommendation } from "@shelfmark/shared";
import { coverUrl } from "../api";
import { RatingStars } from "../book/RatingField";
import { CoverImage } from "../components/CoverImage";
import { Link } from "../components/Link";
import { bookRoute } from "../router";

const THUMB_WIDTH = 28;
const THUMB_SOURCE_WIDTH = 160;

export type LibraryCopy = Pick<Book, "authors" | "language" | "hasCover" | "coverUpdatedAt">;

function collectionWord(collection: CloseToBook["collection"]): string {
  return collection === "wishlist" ? "on your wishlist" : "in your library";
}

export function CloseTo({
  closeTo,
  sentence,
  copy,
}: {
  closeTo: CloseToBook;
  sentence: string;
  copy: LibraryCopy | undefined;
}) {
  const src = copy?.hasCover ? coverUrl(closeTo.bookId, copy.coverUpdatedAt, THUMB_SOURCE_WIDTH) : undefined;
  const spoken = sentence.trim() || `Close to “${closeTo.title}”.`;
  return (
    <div className="relative mt-1 flex max-w-full items-center gap-2 self-start rounded-control bg-control py-0.75 pr-2.5 pl-0.75">
      <CoverImage
        book={{ title: closeTo.title, authors: copy?.authors ?? [], language: copy?.language ?? null }}
        src={src}
        width={THUMB_WIDTH}
      />
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="line-clamp-2 text-meta leading-meta wrap-break-word text-ink">
          <span className="text-muted" aria-hidden="true">
            Close to
          </span>{" "}
          <Link
            to={bookRoute(closeTo.bookId)}
            className="font-semibold text-ink no-underline after:absolute after:inset-0 after:rounded-control after:content-[''] hover:text-ink hover:underline focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-focus-ring focus-visible:after:outline-solid"
          >
            <span aria-hidden="true">{closeTo.title}</span>
            <span className="sr-only">{spoken}</span>
          </Link>
        </p>
        {closeTo.rating === null ? (
          <span className="text-meta leading-tight text-muted" aria-hidden="true">
            {collectionWord(closeTo.collection)}
          </span>
        ) : (
          <span aria-hidden="true" className="flex">
            <RatingStars rating={closeTo.rating} />
          </span>
        )}
      </div>
    </div>
  );
}

export function RecommendationReason({ item, copy }: { item: Recommendation; copy: LibraryCopy | undefined }) {
  if (item.closeTo !== null) return <CloseTo closeTo={item.closeTo} sentence={item.reasons.join(" ")} copy={copy} />;
  return item.reasons.map((reason) => (
    <p key={reason} className="mt-1.5 text-meta leading-meta text-ink-2">
      {reason}
    </p>
  ));
}
