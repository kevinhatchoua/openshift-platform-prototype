import { isTopologyHealthFilter, type TopologyHealthFilter } from "./topologyHealthFilter";

export const TOPO_EXPLORER_LAYOUT_KEY = "ocs-topo-explorer-layout";

export type TopologyExplorerLayoutState = {
  version: 1;
  collapseRepeats: boolean;
  collapsedTierSections: string[];
  expandedAggregates: string[];
  fullyExpandedAggregates: string[];
  networkColumnOrder: string[];
};

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((entry): entry is string => typeof entry === "string" && entry.length > 0);
}

function readRaw(): TopologyExplorerLayoutState | null {
  if (typeof sessionStorage === "undefined") return null;
  try {
    const parsed = JSON.parse(sessionStorage.getItem(TOPO_EXPLORER_LAYOUT_KEY) || "null") as unknown;
    if (!parsed || typeof parsed !== "object") return null;
    const record = parsed as Partial<TopologyExplorerLayoutState>;
    if (record.version !== 1) return null;
    return {
      version: 1,
      collapseRepeats: record.collapseRepeats !== false,
      collapsedTierSections: asStringArray(record.collapsedTierSections),
      expandedAggregates: asStringArray(record.expandedAggregates),
      fullyExpandedAggregates: asStringArray(record.fullyExpandedAggregates),
      networkColumnOrder: asStringArray(record.networkColumnOrder),
    };
  } catch {
    return null;
  }
}

export function readTopologyExplorerLayout(): TopologyExplorerLayoutState | null {
  return readRaw();
}

export function writeTopologyExplorerLayout(state: TopologyExplorerLayoutState): void {
  if (typeof sessionStorage === "undefined") return;
  try {
    sessionStorage.setItem(TOPO_EXPLORER_LAYOUT_KEY, JSON.stringify(state));
  } catch {
    /* sessionStorage unavailable */
  }
}

export function initialCollapseRepeats(): boolean {
  return readRaw()?.collapseRepeats ?? true;
}

export function initialExpandedAggregates(): Set<string> {
  const stored = readRaw()?.expandedAggregates;
  return new Set(stored ?? []);
}

export function initialFullyExpandedAggregates(): Set<string> {
  const stored = readRaw()?.fullyExpandedAggregates;
  return new Set(stored ?? []);
}

const HEALTH_FILTER_STORAGE_KEY = "ocs-topo-explorer-health-filter";

export function readStoredHealthFilter(): TopologyHealthFilter | null {
  if (typeof sessionStorage === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(HEALTH_FILTER_STORAGE_KEY);
    if (!raw || !isTopologyHealthFilter(raw)) return null;
    return raw;
  } catch {
    return null;
  }
}

export function writeStoredHealthFilter(filter: TopologyHealthFilter): void {
  if (typeof sessionStorage === "undefined") return;
  try {
    sessionStorage.setItem(HEALTH_FILTER_STORAGE_KEY, filter);
  } catch {
    /* ignore */
  }
}

export function initialTopologyHealthFilter(): TopologyHealthFilter {
  return readStoredHealthFilter() ?? "unhealthy";
}

export function initialCollapsedTierSections(): Set<string> {
  const stored = readRaw()?.collapsedTierSections;
  return new Set(stored ?? []);
}

export function initialNetworkColumnOrder(): string[] {
  return readRaw()?.networkColumnOrder ?? [];
}