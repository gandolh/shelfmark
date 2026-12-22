import type { Recommendation, RecommendationSource } from "@shelfmark/shared";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { recommendationCoverSrcSet, recommendationCoverUrl } from "../api";
import { createBook, useBooks } from "../books/store";
import { authorLine } from "../components/cover";
import { Button } from "../components/Button";
import { CoverImage } from "../components/CoverImage";
import { ExternalIcon, PlusIcon } from "../components/icons";
import { SegmentedControl } from "../components/SegmentedControl";
import { segmentedItem, segmentedTrack } from "../components/segmented";
import { Tab, TabsList, TabsPanel, TabsRoot } from "../components/ui/Tabs";
import { cn } from "../lib/cn";
import { takeScansOf } from "../offline/queueStore";
import { AskClaudeDialog } from "./AskClaudeDialog";
import { RecommendationReason, type LibraryCopy } from "./CloseTo";
import { initialTab, readTab, writeTab, type SourceTab } from "./tab";
import type { RecommendationsState } from "./useRecommendations";

const TEXT = "text-meta leading-meta text-ink-2";

const TABS: readonly { value: SourceTab; label: string }[] = [
  { value: "similar", label: "Similar books" },
  { value: "claude", label: "From your AI" },
];

export function Recommendations({ recs }: { recs: RecommendationsState }) {
  const [chosen, setChosen] = useState<SourceTab | null>(readTab);
  const counts = useMemo(
    () => ({
      similar: recs.items.filter((item) => item.source === "similar").length,
      claude: recs.items.filter((item) => item.source === "claude").length,
    }),
    [recs.items],
  );
  const tab = chosen ?? initialTab(null, counts);

  return (
    <section aria-labelledby="recs-heading" className="rounded-container bg-surface p-5 max-md:p-4">
      <h2 id="recs-heading" className="font-book text-heading leading-heading font-semibold">
        Recommendations
      </h2>
      <TabsRoot
        value={tab}
        onValueChange={(next: SourceTab) => {
          setChosen(next);
          writeTab(next);
        }}
      >
        <TabsList aria-label="Where they come from" className={segmentedTrack("regular", "mt-3 max-md:flex")}>
          {TABS.map(({ value, label }) => (
            <Tab
              key={value}
              value={value}
              className={segmentedItem("regular", "max-md:flex-1")}
              data-label={`${label} ${counts[value]}`}
            >
              <span>
                {label} <span className="text-muted tabular-nums">{counts[value]}</span>
              </span>
            </Tab>
          ))}
        </TabsList>
        {TABS.map(({ value }) => (
          <TabsPanel key={value} value={value}>
            {value === "similar" ? (
              <SimilarHeader recs={recs} has={counts.similar > 0} />
            ) : (
              <ClaudeHeader recs={recs} />
            )}
            <SourceList recs={recs} source={value} />
          </TabsPanel>
        ))}
      </TabsRoot>
    </section>
  );
}

function PanelHeader({ text, status, action }: { text: string; status: ReactNode; action: ReactNode }) {
  return (
    <div className="mt-4 flex max-w-prose flex-col gap-3">
      <p className={TEXT}>{text}</p>
      <div className="flex items-center gap-x-4 gap-y-2 max-md:flex-col max-md:items-start">
        <div className="flex-none">{action}</div>
        {status}
      </div>
    </div>
  );
}

function SimilarHeader({ recs, has }: { recs: RecommendationsState; has: boolean }) {
  const [startError, setStartError] = useState<string | null>(null);
  const job = recs.refresh;
  const running = job?.state === "running";

  let status: ReactNode = null;
  if (startError) {
    status = (
      <p className="text-meta leading-meta font-semibold text-ink" role="alert">
        {startError}
      </p>
    );
  } else if (job?.state === "running") {
    const words =
      job.step === "catalog"
        ? `Asking Open Library, ${job.done} of ${job.total}…`
        : job.done === 0
          ? "Loading the model…"
          : `Comparing ${job.done} of ${job.total} books…`;
    status = (
      <p className="text-meta leading-meta text-ink" role="status">
        {words}
      </p>
    );
  } else if (job?.state === "failed") {
    status = (
      <p className="text-meta leading-meta font-semibold text-ink" role="alert">
        {job.message}
      </p>
    );
  } else if (job?.state === "done") {
    status = (
      <p className="text-meta leading-meta text-ink" role="status">
        {job.message ?? `Found ${job.added} similar ${job.added === 1 ? "book" : "books"}.`}
      </p>
    );
  }

  return (
    <PanelHeader
      text="Shelfmark’s own model compares your books with Open Library’s and keeps the closest. Only author and subject searches leave the server."
      status={status}
      action={
        <Button
          disabled={running}
          onClick={() => {
            setStartError(null);
            void recs.startRefresh().then(setStartError);
          }}
        >
          {running ? "Finding…" : has ? "Find again" : "Find similar books"}
        </Button>
      }
    />
  );
}

function ClaudeHeader({ recs }: { recs: RecommendationsState }) {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const job = recs.job;

  let status: ReactNode = null;
  if (job?.state === "running") {
    status = (
      <p className="text-meta leading-meta text-ink" role="status">
        Checking {job.checked} of {job.total} in Open Library…
      </p>
    );
  } else if (job?.state === "done") {
    const missing = job.notFound.length;
    const unchecked = job.unchecked.length;
    status = (
      <p className="text-meta leading-meta text-ink" role="status">
        Added {job.added}
        {missing > 0 ? `; ${missing} not found in Open Library` : ""}
        {unchecked > 0 ? `; ${unchecked} not checked, because Open Library didn’t answer` : ""}.
      </p>
    );
  }

  return (
    <PanelHeader
      text="Hand your AI a copy of your library and a ready prompt, then import its answer. Every book it names is checked in Open Library first."
      status={status}
      action={
        <>
          <Button ref={opener} aria-haspopup="dialog" onClick={() => setOpen(true)}>
            Ask your AI…
          </Button>
          {open && <AskClaudeDialog recs={recs} onClose={() => setOpen(false)} returnFocus={() => opener.current} />}
        </>
      }
    />
  );
}

const EMPTY: Record<RecommendationSource, string> = {
  similar:
    "No similar books yet. Find similar books compares your library with Open Library’s; the first time takes a minute or two.",
  claude: "Nothing from your AI yet. Ask your AI, paste its answer, and the books it names show here.",
  series: "",
};

function SourceList({ recs, source }: { recs: RecommendationsState; source: RecommendationSource }) {
  const [language, setLanguage] = useState("all");
  const { books } = useBooks();
  const library = useMemo(() => new Map(books.map((book) => [book.id, book])), [books]);
  const items = useMemo(() => recs.items.filter((item) => item.source === source), [recs.items, source]);
  const languages = useMemo(
    () => [...new Set(items.map((item) => item.language).filter((code): code is string => code !== null))].sort(),
    [items],
  );
  const active = languages.includes(language) ? language : "all";
  const shown = items.filter((item) => active === "all" || item.language === active);

  if (recs.status === "loading") return null;
  if (recs.status === "error") {
    return (
      <p className={cn(TEXT, "mt-5 font-semibold text-ink")} role="alert">
        {recs.error}
      </p>
    );
  }
  if (items.length === 0) {
    if (source === "similar" && recs.refresh?.state === "running") return null;
    return <p className={cn(TEXT, "mt-5 max-w-prose")}>{EMPTY[source]}</p>;
  }

  return (
    <>
      {languages.length > 1 && (
        <SegmentedControl
          label="Language"
          size="small"
          className="mt-4"
          value={active}
          options={[
            { value: "all", label: "All" },
            ...languages.map((code) => ({ value: code, label: code.toUpperCase() })),
          ]}
          onChange={setLanguage}
        />
      )}
      <ul className="mt-4 grid list-none grid-cols-2 gap-x-10 max-lg:grid-cols-1">
        {shown.map((item) => (
          <Row
            key={item.key}
            item={item}
            recs={recs}
            copy={item.closeTo === null ? undefined : library.get(item.closeTo.bookId)}
          />
        ))}
      </ul>
    </>
  );
}

function Row({
  item,
  recs,
  copy,
}: {
  item: Recommendation;
  recs: RecommendationsState;
  copy: LibraryCopy | undefined;
}) {
  const [adding, setAdding] = useState<"idle" | "saving" | "failed">("idle");

  const add = async () => {
    setAdding("saving");
    try {
      const book = await createBook({
        title: item.title,
        authors: [...item.authors],
        collection: "wishlist",
        shelf: null,
        status: "unread",
        ...(item.isbn13 ? { isbn13: item.isbn13 } : {}),
        ...(item.year ? { publishedYear: item.year } : {}),
        ...(item.language ? { language: item.language } : {}),
        metadataSource: "openlibrary",
      });
      await takeScansOf(book.isbn13, null);
      await recs.reload();
    } catch {
      setAdding("failed");
    }
  };

  return (
    <li className="grid grid-cols-[4rem_1fr] items-start gap-x-4 border-t border-divider py-4">
      <CoverImage
        book={{ title: item.title, authors: item.authors, language: item.language }}
        src={item.coverUrl === null ? undefined : recommendationCoverUrl(item.key, 160)}
        srcSet={item.coverUrl === null ? undefined : recommendationCoverSrcSet(item.key)}
        width={64}
        className="md:row-span-2"
      />
      <div className="flex min-w-0 flex-col">
        <h3 className="font-book text-row-title leading-row-title font-semibold text-ink">{item.title}</h3>
        <p className="mt-0.5 text-meta leading-meta text-muted">
          {authorLine(item.authors)}
          {item.year !== null && <span className="tabular-nums"> · {item.year}</span>}
          {item.language !== null && ` · ${item.language.toUpperCase()}`}
        </p>
        <RecommendationReason item={item} copy={copy} />
      </div>
      <div className="col-start-2 mt-2.5 flex flex-wrap items-center gap-x-1 gap-y-1 max-md:col-span-2 max-md:col-start-1">
        <Button
          size="compact"
          icon={<PlusIcon size={16} />}
          className="-ml-0.5"
          disabled={adding === "saving"}
          onClick={() => void add()}
        >
          Add to wishlist
        </Button>
        <Button
          size="compact"
          variant="quiet"
          className="text-ink-2 hover:text-ink active:text-ink"
          onClick={() => void recs.dismiss(item.key)}
        >
          Not interested
        </Button>
        {item.openLibraryUrl && (
          <a
            className="ml-auto inline-flex min-h-control items-center justify-center gap-1 px-1 text-meta leading-tight text-accent hover:text-accent-press max-md:min-h-touch max-md:min-w-touch"
            href={item.openLibraryUrl}
            target="_blank"
            rel="noreferrer"
          >
            <span className="max-md:sr-only">Open Library</span>
            <ExternalIcon size={16} />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        )}
      </div>
      {adding === "failed" && (
        <p
          className="col-start-2 mt-1.5 text-meta leading-meta font-semibold text-ink max-md:col-span-2 max-md:col-start-1"
          role="alert"
        >
          Not saved. Try again.
        </p>
      )}
    </li>
  );
}
