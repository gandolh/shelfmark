import { buttonClass } from "../components/Button";
import { STATUSES, type Book, type BulkChange } from "@shelfmark/shared";
import { useMemo, useState } from "react";
import { STATUS_LABELS } from "../add/StatusPicker";
import { ApiError, isApiError } from "../api";
import { bulkChangeBooks, refreshBooks } from "../books/store";
import { Button } from "../components/Button";
import { Menu, type MenuItem, type MenuSection } from "../components/ui/Menu";
import { bookCount, describeResult, shelfChoices, tagChoices } from "./bulk";
import { AddTagsDialog, DeleteBooksDialog, RemoveTagsDialog, ShelfDialog } from "./BulkDialogs";
import { summarizeSelection } from "./selection";
import { clearSelection, dropFromSelection } from "./state";
import { messageOf } from "./ViewDialog";

type DialogKind = "shelf" | "addTags" | "removeTags" | "delete";

export interface BulkNotice {
  text: string;
  visible: boolean;
}

export interface BulkBarProps {
  selected: readonly Book[];
  everyPage: boolean;
  books: readonly Book[];
  desktop: boolean;
  onNotice: (notice: BulkNotice) => void;
}

const STALE =
  "Nothing was changed: some of these books are no longer in your library. The list is up to date now, so try again.";

export function BulkBar({ selected, everyPage, books, desktop, onNotice }: BulkBarProps) {
  const [dialog, setDialog] = useState<DialogKind | null>(null);
  const [returnFocus, setReturnFocus] = useState<HTMLElement | null>(null);
  const summary = summarizeSelection(selected);
  const shelves = useMemo(() => shelfChoices(books), [books]);
  const tagsOnSelected = useMemo(() => tagChoices(selected), [selected]);
  const allTags = useMemo(() => tagChoices(books).map((tag) => tag.name), [books]);

  const open = (kind: DialogKind) => {
    setReturnFocus(document.activeElement instanceof HTMLElement ? document.activeElement : null);
    setDialog(kind);
  };
  const close = () => setDialog(null);

  const run = async (change: BulkChange): Promise<void> => {
    const ids = selected.map((book) => book.id);
    let result;
    try {
      result = await bulkChangeBooks({ ids, change });
    } catch (error) {
      if (!isApiError(error, "validation")) throw error;
      void refreshBooks();
      throw new ApiError(error.status, error.code, STALE, { cause: error });
    }
    const text = describeResult(change, result);
    if (change.kind === "delete") {
      dropFromSelection(result.deleted);
      onNotice({ text, visible: false });
    } else {
      onNotice({ text, visible: true });
    }
  };

  const setStatus = (status: (typeof STATUSES)[number]) => {
    run({ kind: "status", status }).catch((error: unknown) =>
      onNotice({ text: messageOf(error, "The status wasn't changed. Try again."), visible: true }),
    );
  };
  const statusItems: MenuItem[] = STATUSES.map((status) => ({
    label: STATUS_LABELS[status],
    onSelect: () => setStatus(status),
  }));

  const noOwned = summary.owned === 0;
  const noTags = tagsOnSelected.length === 0;

  const count = (
    <p className="mr-1 text-meta font-semibold whitespace-nowrap text-ink max-md:text-body">
      <span className="tabular-nums">{summary.count.toLocaleString("en-GB")}</span> selected
    </p>
  );

  const clear = (
    <Button variant="quiet" onClick={clearSelection}>
      Clear
    </Button>
  );

  let bar;
  if (desktop) {
    bar = (
      <>
        {count}
        <Button
          onClick={() => open("shelf")}
          disabled={noOwned}
          title={noOwned ? "Only owned books sit on shelves" : undefined}
        >
          Move to shelf…
        </Button>
        <Menu label="Set your status" sections={[{ items: statusItems }]} trigger="Set your status" />
        <Button onClick={() => open("addTags")}>Add tags…</Button>
        <Button
          onClick={() => open("removeTags")}
          disabled={noTags}
          title={noTags ? "None of these books has a tag" : undefined}
        >
          Remove tags…
        </Button>
        <Button onClick={() => open("delete")}>Delete…</Button>
        {clear}
      </>
    );
  } else {
    const sections: MenuSection[] = [
      {
        items: [
          { label: "Move to shelf…", disabled: noOwned, onSelect: () => open("shelf") },
          { label: "Add tags…", onSelect: () => open("addTags") },
          { label: "Remove tags…", disabled: noTags, onSelect: () => open("removeTags") },
        ],
      },
      { label: "Set your status", items: statusItems },
      { items: [{ label: "Delete…", onSelect: () => open("delete") }] },
    ];
    bar = (
      <>
        {count}
        <div className="-mr-1 flex items-center gap-0.5">
          <Menu
            label={`Change ${bookCount(summary.count)}`}
            sections={sections}
            trigger="Actions"
            triggerClassName={buttonClass({ variant: "quiet", size: "regular" })}
            align="end"
          />
          {clear}
        </div>
      </>
    );
  }

  const shared = { desktop, returnFocus, onClose: close };
  return (
    <>
      {bar}
      {dialog === "shelf" && (
        <ShelfDialog
          {...shared}
          owned={summary.owned}
          wishlist={summary.count - summary.owned}
          shelves={shelves}
          onSubmit={(shelf) => run({ kind: "shelf", shelf })}
        />
      )}
      {dialog === "addTags" && (
        <AddTagsDialog
          {...shared}
          count={summary.count}
          suggestions={allTags}
          onSubmit={(tags) => run({ kind: "addTags", tags })}
        />
      )}
      {dialog === "removeTags" && (
        <RemoveTagsDialog
          {...shared}
          count={summary.count}
          tags={tagsOnSelected}
          onSubmit={(tags) => run({ kind: "removeTags", tags })}
        />
      )}
      {dialog === "delete" && (
        <DeleteBooksDialog
          {...shared}
          count={summary.count}
          everyPage={everyPage}
          onConfirm={() => run({ kind: "delete" })}
        />
      )}
    </>
  );
}
