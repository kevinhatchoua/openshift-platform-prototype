import { useSyncExternalStore } from "react";

const STORAGE_KEY = "ocs-topo-mtu-applied";

let applied = new Set<string>(readApplied());
let snapshot = [...applied];
const listeners = new Set<() => void>();

function readApplied(): string[] {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function publish() {
  snapshot = [...applied];
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    /* sessionStorage unavailable */
  }
  listeners.forEach((listener) => listener());
}

export function mtuAppliedKey(warning: { resourceId: string; networkLabel: string }): string {
  return `${warning.resourceId}:${warning.networkLabel}`;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return snapshot;
}

export function useAppliedMtuKeys(): string[] {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function applyMtuFixes(keys: string[]) {
  let changed = false;
  keys.forEach((key) => {
    if (applied.has(key)) return;
    applied.add(key);
    changed = true;
  });
  if (changed) publish();
}
