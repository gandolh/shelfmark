import { toolClass } from "./tool";
import type { SavedView } from "@shelfmark/shared";
import { useMemo, useState } from "react";
import { Menu, type MenuSection } from "../components/ui/Menu";
import { ChevronDownIcon, ViewsIcon } from "./icons";
import type { Layout, ViewMode } from "./prefs";
import {
  applyView,
  currentStateOf,
  currentViewState,
  forgetView,
  matchingView,
  rememberView,
  updatedViewState,
  useLastViewId,
} from "./savedViews";
import { deleteView, patchView, saveView, useSavedViews } from "./savedViewsStore";
import { useLibraryFilters, useLibraryPrefs } from "./state";
import { DeleteViewDialog, NameDialog } from "./ViewDialog";

type DialogState = { kind: "save" } | { kind: "rename"; view: SavedView } | { kind: "delete"; view: SavedView };

export interface ViewsMenuProps {
  layout: Layout;
  mode: ViewMode;
  align?: "start" | "end";
}

export function ViewsMenu({ layout, mode, align = "start" }: ViewsMenuProps) {
  const { views, status, refresh } = useSavedViews();
  const prefs = useLibraryPrefs(layout);
  const filters = useLibraryFilters();
  const lastId = useLastViewId();
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [returnFocus, setReturnFocus] = useState<HTMLElement | null>(null);
  const [failed, setFailed] = useState(false);
  const desktop = layout === "desktop";

  const current = useMemo(() => currentViewState(prefs, filters), [prefs, filters]);
  const matched = matchingView(views, current, mode);
  const onView = matched ?? views.find((view) => view.id === lastId);

  const open = (next: DialogState) => {
    setReturnFocus(document.activeElement instanceof HTMLElement ? document.activeElement : null);
    setFailed(false);
    setDialog(next);
  };

  const update = (view: SavedView) => {
    setFailed(false);
    patchView(view.id, { state: updatedViewState(view, currentStateOf(layout), mode) }).then(
      () => rememberView(view.id),
      () => setFailed(true),
    );
  };

  const sections: MenuSection[] = [];
  if (status === "loading") {
    sections.push({ label: "Loading saved views…", items: [] });
  } else if (status === "error") {
    sections.push({ items: [{ label: "Saved views didn't load. Try again", onSelect: () => void refresh() }] });
  } else if (views.length > 0) {
    sections.push({
      items: views.map((view) => ({
        label: view.name,
        detail: view === matched ? "Current" : undefined,
        onSelect: () => applyView(layout, view),
      })),
    });
  }
  sections.push({
    label: status === "ready" && views.length === 0 ? "No saved views yet" : undefined,
    items: [{ label: "Save current view…", onSelect: () => open({ kind: "save" }) }],
  });
  if (onView) {
    sections.push({
      label: `“${onView.name}”`,
      items: [
        { label: "Update to current", disabled: onView === matched, onSelect: () => update(onView) },
        { label: "Rename…", onSelect: () => open({ kind: "rename", view: onView }) },
        { label: "Delete…", onSelect: () => open({ kind: "delete", view: onView }) },
      ],
    });
  }

  const text = matched?.name ?? "Views";
  return (
    <>
      <Menu
        label="Views"
        sections={sections}
        trigger={
          <>
            <ViewsIcon />
            <span
              className="inline-grid max-w-45 grid-cols-[minmax(0,auto)] after:pointer-events-none after:invisible after:overflow-hidden after:font-semibold after:text-ellipsis after:whitespace-nowrap after:content-[attr(data-label)] after:select-none after:[grid-area:1_/_1] max-md:max-w-32"
              data-label={text}
            >
              <span className="overflow-hidden text-ellipsis whitespace-nowrap [grid-area:1_/_1]">{text}</span>
            </span>
            <ChevronDownIcon size={14} />
          </>
        }
        triggerLabel={matched ? `Views, ${matched.name}` : undefined}
        triggerClassName={toolClass(
          layout === "phone"
            ? "max-md:-mr-2 max-md:min-h-0 max-md:items-baseline max-md:pt-3 max-md:pb-4 max-md:[&_svg]:self-center"
            : undefined,
        )}
        align={align}
      />
      {failed && (
        <span role="alert" className="sr-only">
          The view wasn't updated. Try again.
        </span>
      )}
      {dialog?.kind === "save" && (
        <NameDialog
          title="Save current view"
          intro="The tab, filters, sort and columns you have now, under a name, on every device you sign in on."
          submitLabel="Save view"
          desktop={desktop}
          returnFocus={returnFocus}
          onSubmit={async (name) => rememberView((await saveView({ name, state: currentStateOf(layout) })).id)}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === "rename" && (
        <NameDialog
          title="Rename view"
          submitLabel="Rename"
          initialName={dialog.view.name}
          desktop={desktop}
          returnFocus={returnFocus}
          onSubmit={async (name) => void (await patchView(dialog.view.id, { name }))}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === "delete" && (
        <DeleteViewDialog
          name={dialog.view.name}
          desktop={desktop}
          returnFocus={returnFocus}
          onConfirm={async () => {
            await deleteView(dialog.view.id);
            forgetView(dialog.view.id);
          }}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
}
