import {
  savedViewListSchema,
  savedViewSchema,
  type SavedView,
  type SavedViewCreate,
  type SavedViewPatch,
} from "@shelfmark/shared";
import { useEffect, useMemo, useSyncExternalStore } from "react";
import { ApiError, apiRequest, isApiError } from "../api";
import { authClient } from "../auth/session";
import { resetWhenSignedOut, whenSignedIn } from "../books/store";

export const NAME_TAKEN = "conflict";

export interface ViewsSource {
  list(): Promise<SavedView[]>;
  create(body: SavedViewCreate): Promise<SavedView>;
  patch(id: number, patch: SavedViewPatch): Promise<SavedView>;
  remove(id: number): Promise<void>;
}

export const viewsApi: ViewsSource = {
  list: async () => (await apiRequest("/api/views", { schema: savedViewListSchema })).views,
  create: (body) => apiRequest("/api/views", { method: "POST", body, schema: savedViewSchema }),
  patch: (id, patch) => apiRequest(`/api/views/${id}`, { method: "PATCH", body: patch, schema: savedViewSchema }),
  remove: (id) => apiRequest(`/api/views/${id}`, { method: "DELETE" }),
};

export interface ViewsState {
  readonly views: readonly SavedView[];
  readonly status: "loading" | "ready" | "error";
  readonly error: ApiError | null;
}

const INITIAL: ViewsState = { views: [], status: "loading", error: null };

function inOrder(views: readonly SavedView[]): SavedView[] {
  return [...views]
    .sort((a, b) => a.position - b.position || a.id - b.id)
    .map((view, position) => (view.position === position ? view : { ...view, position }));
}

export function createViewsStore(source: ViewsSource) {
  let state = INITIAL;
  let started = false;
  let inFlight: Promise<void> | null = null;
  let generation = 0;
  const listeners = new Set<() => void>();

  function set(next: Partial<ViewsState>): void {
    state = { ...state, ...next };
    for (const listener of listeners) listener();
  }

  function load(): Promise<void> {
    if (inFlight) return inFlight;
    started = true;
    const run = generation;
    if (state.status === "error") set({ status: "loading", error: null });
    const request = source.list().then(
      (views) => {
        if (run === generation) set({ views: inOrder(views), status: "ready", error: null });
      },
      (error: unknown) => {
        if (run !== generation) return;
        set({ status: state.status === "ready" ? "ready" : "error", error: toApiError(error) });
      },
    );
    const tracked: Promise<void> = request.finally(() => {
      if (inFlight === tracked) inFlight = null;
    });
    inFlight = tracked;
    return tracked;
  }

  const put = (view: SavedView) =>
    set({
      views: inOrder(
        state.views.some((v) => v.id === view.id)
          ? state.views.map((v) => (v.id === view.id ? view : v))
          : [...state.views, view],
      ),
    });

  return {
    getState: (): ViewsState => state,

    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    ensureLoaded(): void {
      if (!started) void load();
    },

    refreshIfLoaded(): void {
      if (started) void load();
    },

    refresh: load,

    async create(body: SavedViewCreate): Promise<SavedView> {
      const view = await source.create(body);
      put(view);
      return view;
    },

    async patch(id: number, patch: SavedViewPatch): Promise<SavedView> {
      let view: SavedView;
      try {
        view = await source.patch(id, patch);
      } catch (error) {
        if (isApiError(error, "not_found")) void load();
        throw error;
      }
      if (patch.position !== undefined) await load();
      else put(view);
      return view;
    },

    async remove(id: number): Promise<void> {
      try {
        await source.remove(id);
      } catch (error) {
        if (!isApiError(error, "not_found")) throw error;
      }
      set({ views: inOrder(state.views.filter((v) => v.id !== id)) });
    },

    reset(): void {
      generation += 1;
      started = false;
      inFlight = null;
      set(INITIAL);
    },
  };
}

export type ViewsStore = ReturnType<typeof createViewsStore>;

function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  return new ApiError(0, "bad_response", "The saved views couldn't be loaded.", { cause: error });
}

const store = createViewsStore(viewsApi);
resetWhenSignedOut(store, authClient());
whenSignedIn(authClient(), store.refreshIfLoaded);

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") store.refreshIfLoaded();
  });
}

export interface ViewsView extends ViewsState {
  refresh: () => Promise<void>;
}

export function useSavedViews(): ViewsView {
  const state = useSyncExternalStore(store.subscribe, store.getState);
  useEffect(() => store.ensureLoaded(), []);
  return useMemo(() => ({ ...state, refresh: store.refresh }), [state]);
}

export const saveView = (body: SavedViewCreate): Promise<SavedView> => store.create(body);
export const patchView = (id: number, patch: SavedViewPatch): Promise<SavedView> => store.patch(id, patch);
export const deleteView = (id: number): Promise<void> => store.remove(id);
