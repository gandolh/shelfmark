import { useSyncExternalStore } from "react";
import { Workbox } from "workbox-window";
import { appBase } from "../base";

let waiting = false;
let workbox: Workbox | null = null;
const listeners = new Set<() => void>();

function setWaiting(value: boolean): void {
  waiting = value;
  listeners.forEach((notify) => notify());
}

export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator) || workbox !== null) return;
  const base = appBase();
  workbox = new Workbox(`${base}sw.js`, { scope: base });
  workbox.addEventListener("waiting", () => setWaiting(true));
  void workbox.register();
}

export function applyUpdate(): void {
  const wb = workbox;
  if (wb === null) return;
  wb.addEventListener("controlling", () => window.location.reload());
  wb.messageSkipWaiting();
}

function subscribe(notify: () => void): () => void {
  listeners.add(notify);
  return () => listeners.delete(notify);
}

export function useUpdateWaiting(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => waiting,
    () => false,
  );
}
