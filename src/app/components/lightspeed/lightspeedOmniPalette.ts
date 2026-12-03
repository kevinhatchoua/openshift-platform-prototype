import { COMPUTE_NODES_LIST } from "../../pages/compute/nodeDetailData";
import { PODS, podDetailPath } from "../../pages/workloads/podListData";

export type LightspeedBarMode = "search" | "ask";

export type SearchPrefixId = "pod" | "project" | "node" | "route" | "alert" | "operator" | "doc";

export type PaletteResource = {
  id: string;
  prefix: SearchPrefixId;
  label: string;
  detail: string;
  path: string;
  /** Unhealthy or firing. Shown before the user types. */
  attention: boolean;
};

export type PaletteSuggestion = { id: string; text: string; source: string };

export type PaletteChat = { id: string; title: string; prompt: string; when: string };

export type PaletteRecentSearch = { id: string; query: string; when: string };

const RECENT_SEARCH_STORAGE = "ocs-lightspeed-recent-searches";

export const DEFAULT_RECENT_SEARCHES: PaletteRecentSearch[] = [
  { id: "nginx-pods", query: "pod:nginx", when: "Today" },
  { id: "firing-alerts", query: "alert:", when: "Yesterday" },
  { id: "demo-project", query: "project:demo-workloads", when: "Mar 2" },
  { id: "worker-nodes", query: "node:worker", when: "Feb 28" },
];

export const SEARCH_PREFIXES: { id: SearchPrefixId; key: string; hint: string }[] = [
  { id: "pod", key: "pod:", hint: "Search pods" },
  { id: "project", key: "project:", hint: "Search projects" },
  { id: "node", key: "node:", hint: "Search nodes" },
  { id: "route", key: "route:", hint: "Search routes" },
  { id: "alert", key: "alert:", hint: "Search alerts" },
  { id: "operator", key: "operator:", hint: "Search operators" },
  { id: "doc", key: "doc:", hint: "Search documentation" },
];

export const RESOURCE_KIND_LABEL: Record<SearchPrefixId, string> = {
  pod: "Pods",
  project: "Projects",
  node: "Nodes",
  route: "Routes",
  alert: "Alerts",
  operator: "Operators",
  doc: "Documentation",
};

/** Words that mean "show earlier chats" in Ask AI. Search mode ignores them. */
const HISTORY_INTENT = /\b(historical|histories|history|recent|previous|last|past)\b/i;
const HISTORY_STRIP = /\b(historical|histories|history|recent|previous|last|past|chats?|conversations?)\b/gi;

export const AI_SUGGESTIONS: PaletteSuggestion[] = [
  { id: "health", text: "Check cluster health", source: "Suggested for this cluster" },
  { id: "crash", text: "Why are pods crash looping?", source: "Suggested for this cluster" },
  { id: "update", text: "Plan the cluster update", source: "Suggested for this cluster" },
  { id: "alerts", text: "Which alerts are firing?", source: "Suggested for this cluster" },
  {
    id: "operators",
    text: "What operators need an update before the cluster update?",
    source: "From a recent chat",
  },
];

export const RECENT_CHATS: PaletteChat[] = [
  {
    id: "update-blockers",
    title: "Cluster update blockers",
    prompt: "What operators need an update before the cluster update?",
    when: "Yesterday",
  },
  {
    id: "mysql",
    title: "Crash looping mysql pod",
    prompt: "Why is mysql-5f4c4f898d-2fmrq crash looping?",
    when: "Mar 2",
  },
  {
    id: "route-503",
    title: "Route returning 503",
    prompt: "Why is a route returning 503?",
    when: "Feb 26",
  },
];

const SUGGESTION_LIMIT = 5;
const RESOURCE_LIMIT = 20;

function includes(haystack: string, needle: string): boolean {
  return haystack.toLowerCase().includes(needle);
}

export function parseSearchPrefix(query: string): { prefix: SearchPrefixId | null; rest: string } {
  const trimmed = query.trimStart();
  const found = SEARCH_PREFIXES.find((item) => trimmed.toLowerCase().startsWith(item.key));
  if (!found) return { prefix: null, rest: query.trim() };
  return { prefix: found.id, rest: trimmed.slice(found.key.length).trim() };
}

export function isHistoryQuery(query: string): boolean {
  return HISTORY_INTENT.test(query);
}

export function historyRemainder(query: string): string {
  return query.replace(HISTORY_STRIP, " ").replace(/\s+/g, " ").trim();
}

const PROJECT_NAMES = [...new Set(PODS.map((pod) => pod.namespace))].sort();

const RESOURCE_HITS: PaletteResource[] = [
  ...PODS.map((pod) => ({
    id: `pod:${pod.namespace}/${pod.name}`,
    prefix: "pod" as const,
    label: pod.name,
    detail: `${pod.namespace} · ${pod.status}`,
    path: podDetailPath(pod.namespace, pod.name),
    attention: pod.status === "CrashLoopBackOff" || pod.status === "Pending" || pod.status === "Failed",
  })),
  ...PROJECT_NAMES.map((name) => ({
    id: `project:${name}`,
    prefix: "project" as const,
    label: name,
    detail: "Project",
    path: `/administration/namespaces/${encodeURIComponent(name)}`,
    attention: false,
  })),
  ...COMPUTE_NODES_LIST.map((node) => ({
    id: `node:${node.name}`,
    prefix: "node" as const,
    label: node.name,
    detail: `${node.role} · ${node.status}`,
    path: `/compute/nodes/${encodeURIComponent(node.name)}`,
    attention: node.status !== "Ready",
  })),
  ...[
    { name: "console", namespace: "openshift-console" },
    { name: "payments-api", namespace: "demo-workloads" },
    { name: "grafana", namespace: "monitoring" },
  ].map((route) => ({
    id: `route:${route.namespace}/${route.name}`,
    prefix: "route" as const,
    label: route.name,
    detail: `Route in ${route.namespace}`,
    path: `/networking/routes/${encodeURIComponent(route.namespace)}/${encodeURIComponent(route.name)}`,
    attention: false,
  })),
  ...[
    { name: "CannotRetrieveUpdates", detail: "Warning alert" },
    { name: "AlertmanagerReceiversNotConfigured", detail: "Warning alert" },
  ].map((alert) => ({
    id: `alert:${alert.name}`,
    prefix: "alert" as const,
    label: alert.name,
    detail: alert.detail,
    path: "/alerts",
    attention: true,
  })),
  ...["OpenShift GitOps", "Cert Manager", "Elasticsearch Operator"].map((name) => ({
    id: `operator:${name}`,
    prefix: "operator" as const,
    label: name,
    detail: "Installed operator",
    path: `/ecosystem/installed-operators/${encodeURIComponent(name)}`,
    attention: false,
  })),
  ...[
    { label: "Cluster update", path: "/administration/cluster-update" },
    { label: "Pod troubleshooting", path: "/workloads/pods" },
    { label: "Alerting", path: "/alerts" },
    { label: "Network policies", path: "/networking/networkpolicies" },
  ].map((doc) => ({
    id: `doc:${doc.path}`,
    prefix: "doc" as const,
    label: doc.label,
    detail: "Documentation topic",
    path: doc.path,
    attention: false,
  })),
];

export function attentionResources(): PaletteResource[] {
  return RESOURCE_HITS.filter((hit) => hit.attention);
}

export function filterPaletteResources(query: string): PaletteResource[] {
  const { prefix, rest } = parseSearchPrefix(query);
  const needle = (prefix ? rest : query).trim().toLowerCase();
  if (!prefix && !needle) return [];
  return RESOURCE_HITS.filter((hit) => {
    if (prefix && hit.prefix !== prefix) return false;
    if (!needle) return true;
    return includes(hit.label, needle) || includes(hit.detail, needle);
  }).slice(0, RESOURCE_LIMIT);
}

export function filterPaletteSuggestions(query: string): PaletteSuggestion[] {
  const needle = query.trim().toLowerCase();
  const matches = needle
    ? AI_SUGGESTIONS.filter((item) => includes(item.text, needle))
    : AI_SUGGESTIONS;
  return matches.slice(0, SUGGESTION_LIMIT);
}

export function filterRecentChats(query: string): PaletteChat[] {
  if (!isHistoryQuery(query)) return RECENT_CHATS;
  const needle = historyRemainder(query).toLowerCase();
  if (!needle) return RECENT_CHATS;
  return RECENT_CHATS.filter(
    (chat) => includes(chat.title, needle) || includes(chat.prompt, needle),
  );
}

export function readRecentSearches(): PaletteRecentSearch[] {
  try {
    const raw = sessionStorage.getItem(RECENT_SEARCH_STORAGE);
    if (raw) {
      const parsed = JSON.parse(raw) as PaletteRecentSearch[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    /* ignore */
  }
  return DEFAULT_RECENT_SEARCHES;
}

export function recordRecentSearch(query: string): void {
  const trimmed = query.trim();
  if (!trimmed) return;
  const deduped = readRecentSearches().filter((item) => item.query.toLowerCase() !== trimmed.toLowerCase());
  const next: PaletteRecentSearch[] = [
    { id: `search-${Date.now()}`, query: trimmed, when: "Just now" },
    ...deduped,
  ].slice(0, 6);
  try {
    sessionStorage.setItem(RECENT_SEARCH_STORAGE, JSON.stringify(next));
  } catch {
    /* ignore */
  }
}
