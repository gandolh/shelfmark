import type { ImportJob, Recommendation, RecommendationImport, RefreshJob } from "@shelfmark/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, recommendationsApi } from "../api";

const POLL_MS = 1500;

export interface RecommendationsState {
  items: readonly Recommendation[];
  status: "loading" | "ready" | "error";
  error: string | null;
  job: ImportJob | null;
  refresh: RefreshJob | null;
  startImport(picks: RecommendationImport): Promise<string | null>;
  startRefresh(): Promise<string | null>;
  dismiss(key: string): Promise<void>;
  reload(): Promise<void>;
}

const startFailure = (e: unknown, fallback: string) =>
  e instanceof ApiError && e.code === "conflict" ? e.message : e instanceof Error ? e.message : fallback;

function usePoll<T extends { state: string }>(
  running: boolean,
  progress: () => Promise<T>,
  onState: (now: T) => void,
  reload: () => Promise<void>,
  alive: { current: boolean },
) {
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      void progress().then(
        (now) => {
          if (!alive.current) return;
          onState(now);
          if (now.state !== "running") void reload();
        },
        () => undefined,
      );
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [running, progress, onState, reload, alive]);
}

export function useRecommendations(): RecommendationsState {
  const [items, setItems] = useState<readonly Recommendation[]>([]);
  const [status, setStatus] = useState<RecommendationsState["status"]>("loading");
  const [error, setError] = useState<string | null>(null);
  const [job, setJob] = useState<ImportJob | null>(null);
  const [refresh, setRefresh] = useState<RefreshJob | null>(null);
  const alive = useRef(true);

  const reload = useCallback(async () => {
    try {
      const list = await recommendationsApi.list();
      if (!alive.current) return;
      setItems(list);
      setStatus("ready");
      setError(null);
    } catch (e) {
      if (!alive.current) return;
      setError(e instanceof Error ? e.message : "The recommendations did not load.");
      setStatus((was) => (was === "loading" ? "error" : was));
    }
  }, []);

  useEffect(() => {
    alive.current = true;
    void Promise.resolve().then(reload);
    void recommendationsApi.importProgress().then(
      (now) => alive.current && now.state === "running" && setJob(now),
      () => undefined,
    );
    void recommendationsApi.refreshProgress().then(
      (now) => alive.current && now.state === "running" && setRefresh(now),
      () => undefined,
    );
    return () => {
      alive.current = false;
    };
  }, [reload]);

  usePoll(job?.state === "running", recommendationsApi.importProgress, setJob, reload, alive);
  usePoll(refresh?.state === "running", recommendationsApi.refreshProgress, setRefresh, reload, alive);

  const startImport = useCallback(async (picks: RecommendationImport) => {
    try {
      setJob(await recommendationsApi.startImport(picks));
      return null;
    } catch (e) {
      return startFailure(e, "The import did not start.");
    }
  }, []);

  const startRefresh = useCallback(async () => {
    try {
      setRefresh(await recommendationsApi.startRefresh());
      return null;
    } catch (e) {
      return startFailure(e, "Finding similar books did not start.");
    }
  }, []);

  const dismiss = useCallback(
    async (key: string) => {
      setItems((now) => now.filter((item) => item.key !== key));
      try {
        await recommendationsApi.dismiss(key);
      } catch {
        await reload();
      }
    },
    [reload],
  );

  return { items, status, error, job, refresh, startImport, startRefresh, dismiss, reload };
}
