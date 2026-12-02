import { useState, type CSSProperties } from "react";
import { coverSrcSet, coverUrl } from "../api";
import { cn } from "../lib/cn";
import { authorLine, coverSizes, coverTint, TINT_CLASS } from "./cover";

export interface CoverBook {
  title: string;
  authors: readonly string[];
  language?: string | null;
  id?: number;
  hasCover?: boolean;
  coverUpdatedAt?: string | null;
}

export const COVER_CLASS =
  "relative block aspect-[2/3] w-[var(--cover-width,100%)] flex-none overflow-hidden rounded-cover bg-control shadow-cover";
const FACE =
  "absolute inset-0 flex flex-col justify-between pt-[11cqi] pr-[10cqi] pb-[11cqi] pl-[17cqi] text-left leading-[1.12] before:absolute before:inset-y-0 before:start-[7cqi] before:border-s before:border-current/24 before:content-[''] @max-[72px]/cover:pt-[9cqi] @max-[72px]/cover:pr-[8cqi] @max-[72px]/cover:pb-[9cqi] @max-[72px]/cover:pl-[20cqi]";
const TITLE =
  "line-clamp-5 overflow-hidden font-book text-[length:var(--cover-title-size,13cqi)] font-semibold wrap-break-word hyphens-auto text-balance @max-[72px]/cover:hidden";
const INITIAL = "hidden font-book text-[44cqi] leading-none font-semibold @max-[72px]/cover:block";
const BYLINE =
  "line-clamp-2 overflow-hidden border-t border-current pt-[4cqi] font-book text-[8.5cqi] leading-[1.2] wrap-break-word @max-[72px]/cover:hidden";

export interface CoverImageProps {
  book: CoverBook;
  src?: string;
  srcSet?: string;
  width?: number | string;
  sizes?: string;
  alt?: string;
  loading?: "lazy" | "eager";
  className?: string;
}

const SRC_WIDTH = 320;

export function CoverImage({
  book,
  src,
  srcSet,
  width,
  sizes,
  alt = "",
  loading = "lazy",
  className,
}: CoverImageProps) {
  const own = src === undefined && book.hasCover && book.id !== undefined ? book.id : null;
  const url = src ?? (own === null ? null : coverUrl(own, book.coverUpdatedAt, SRC_WIDTH));
  const candidates = srcSet ?? (own === null ? undefined : coverSrcSet(own, book.coverUpdatedAt));
  const box = typeof width === "number" ? width : SRC_WIDTH;
  const [failed, setFailed] = useState<string | null>(null);
  const style =
    width === undefined
      ? undefined
      : ({ "--cover-width": typeof width === "number" ? `${width}px` : width } as CSSProperties);
  const classes = (...extra: (string | false | undefined)[]) => cn(COVER_CLASS, ...extra, className);

  if (url !== null && failed !== url) {
    return (
      <span className={classes()} style={style}>
        <img
          className="size-full object-cover"
          src={url}
          srcSet={candidates}
          sizes={candidates === undefined ? undefined : (sizes ?? coverSizes(width))}
          width={box}
          height={box * 1.5}
          alt={alt}
          loading={loading}
          decoding="async"
          draggable={false}
          onError={() => setFailed(url)}
        />
      </span>
    );
  }

  const author = authorLine(book.authors);
  const tint = coverTint(book.title);
  return (
    <span
      className={classes("@container/cover", TINT_CLASS[tint - 1])}
      style={{ ...style, "--cover-title-size": titleSize(book.title) } as CSSProperties}
      data-tint={tint}
      {...(alt ? { role: "img", "aria-label": alt } : { "aria-hidden": true })}
    >
      <span className={FACE} lang={book.language ?? undefined}>
        <span className={INITIAL}>{[...book.title.trim()][0]?.toUpperCase()}</span>
        <span className={TITLE}>{book.title}</span>
        {author && <span className={BYLINE}>{author}</span>}
      </span>
    </span>
  );
}

function titleSize(title: string): string {
  const longest = Math.max(1, ...title.split(/\s+/).map((word) => [...word].length));
  return `${Math.max(7, Math.min(13, 112 / longest)).toFixed(2)}cqi`;
}
