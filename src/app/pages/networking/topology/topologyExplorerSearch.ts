import { CNV1_TIERS, type Cnv1Card, type Cnv1Network, type Cnv1TierId } from "./cnv1Model";

export type TopologySearchCriteria = {
  text: string;
  role: string;
  namespace: string;
  tier: Cnv1TierId | "all";
  /** Kubernetes label selector; use key=value or key substring. */
  labelSelector: string;
  /** Space-separated tokens; supports role:, kind:, namespace:, ns:, label:, section:. */
  customQuery: string;
};

export function emptyTopologySearchCriteria(): TopologySearchCriteria {
  return { text: "", role: "", namespace: "", tier: "all", labelSelector: "", customQuery: "" };
}

/** OVN logical roles and Kubernetes connectivity kinds shown on the ladder. */
export const TOPOLOGY_OBJECT_ROLE_OPTIONS: string[] = [
  "External switch",
  "Gateway router",
  "Join switch",
  "Transit switch",
  "Transit router",
  "Cluster router",
  "Node switch",
  "Layer2 switch",
  "Localnet switch",
  "Service",
  "Route",
  "NetworkPolicy",
  "MultiNetworkPolicy",
];

export function topologySearchIsActive(criteria: TopologySearchCriteria): boolean {
  return (
    criteria.text.trim().length > 0 ||
    criteria.role.trim().length > 0 ||
    criteria.namespace.trim().length > 0 ||
    criteria.tier !== "all" ||
    criteria.labelSelector.trim().length > 0 ||
    criteria.customQuery.trim().length > 0
  );
}

function cardHaystack(card: Cnv1Card, network: Cnv1Network | undefined): string {
  const labelText = card.labels
    ? Object.entries(card.labels)
        .map(([key, value]) => `${key}=${value}`)
        .join(" ")
    : "";
  return [
    card.label,
    card.role,
    card.detail,
    card.nodeName,
    network?.label,
    card.namespace,
    labelText,
    ...(card.addresses ?? []),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

function cardLabelHaystack(card: Cnv1Card): string {
  if (!card.labels) return "";
  return Object.entries(card.labels)
    .map(([key, value]) => `${key}=${value}`)
    .join(" ")
    .toLowerCase();
}

function cardMatchesLabelSelector(card: Cnv1Card, selector: string): boolean {
  const raw = selector.trim();
  if (!raw) return true;
  const haystack = cardLabelHaystack(card);
  const needle = raw.toLowerCase();
  if (raw.includes("=")) {
    const eq = raw.indexOf("=");
    const key = raw.slice(0, eq).trim().toLowerCase();
    const value = raw.slice(eq + 1).trim().toLowerCase();
    if (card.labels) {
      const matchKey = Object.keys(card.labels).find((k) => k.toLowerCase() === key);
      if (matchKey && card.labels[matchKey].toLowerCase() === value) return true;
    }
    return haystack.includes(`${key}=${value}`);
  }
  if (card.labels && Object.keys(card.labels).some((k) => k.toLowerCase().includes(needle))) return true;
  return haystack.includes(needle);
}

function tierMatchesToken(card: Cnv1Card, value: string): boolean {
  const needle = value.trim().toLowerCase();
  if (!needle) return true;
  if (card.tier.toLowerCase() === needle) return true;
  const tier = CNV1_TIERS.find((t) => t.id.toLowerCase() === needle || t.label.toLowerCase().includes(needle));
  return tier ? card.tier === tier.id : false;
}

function cardMatchesCustomQuery(
  card: Cnv1Card,
  network: Cnv1Network,
  query: string,
  resolveNetwork: (id: string) => Cnv1Network | undefined,
): boolean {
  const q = query.trim();
  if (!q) return true;
  const resolved = resolveNetwork(card.networkId) ?? network;
  const tokens = q.split(/\s+/).filter(Boolean);
  for (const token of tokens) {
    const colon = token.indexOf(":");
    if (colon > 0) {
      const key = token.slice(0, colon).toLowerCase();
      const val = token.slice(colon + 1).toLowerCase();
      if (key === "role" || key === "kind") {
        if (!card.role.toLowerCase().includes(val)) return false;
      } else if (key === "namespace" || key === "ns") {
        if (!(card.namespace ?? "").toLowerCase().includes(val)) return false;
      } else if (key === "section" || key === "tier") {
        if (!tierMatchesToken(card, val)) return false;
      } else if (key === "label") {
        if (!cardMatchesLabelSelector(card, token.slice(colon + 1))) return false;
      } else if (!cardHaystack(card, resolved).includes(token.toLowerCase())) {
        return false;
      }
    } else if (!cardHaystack(card, resolved).includes(token.toLowerCase())) {
      return false;
    }
  }
  return true;
}

/** Text and advanced fields compose with AND; toolbar network/node/resource filters are applied separately. */
export function cardMatchesTopologySearch(
  card: Cnv1Card,
  network: Cnv1Network,
  criteria: TopologySearchCriteria,
  resolveNetwork: (id: string) => Cnv1Network | undefined,
): boolean {
  if (!topologySearchIsActive(criteria)) return true;
  const resolved = resolveNetwork(card.networkId) ?? network;
  const text = criteria.text.trim().toLowerCase();
  if (text && !cardHaystack(card, resolved).includes(text)) return false;
  const roleNeedle = criteria.role.trim().toLowerCase();
  if (roleNeedle && !card.role.toLowerCase().includes(roleNeedle)) return false;
  const namespaceNeedle = criteria.namespace.trim().toLowerCase();
  if (namespaceNeedle && (card.namespace ?? "").toLowerCase() !== namespaceNeedle) return false;
  if (criteria.tier !== "all" && card.tier !== criteria.tier) return false;
  if (!cardMatchesLabelSelector(card, criteria.labelSelector)) return false;
  if (!cardMatchesCustomQuery(card, network, criteria.customQuery, resolveNetwork)) return false;
  return true;
}

export function topologySearchChipLabels(criteria: TopologySearchCriteria): { id: string; label: string }[] {
  const chips: { id: string; label: string }[] = [];
  const text = criteria.text.trim();
  if (text) chips.push({ id: "search-text", label: `Name or IP: ${text}` });
  if (criteria.role.trim()) chips.push({ id: "search-role", label: `Object role: ${criteria.role.trim()}` });
  if (criteria.namespace.trim()) chips.push({ id: "search-namespace", label: `Namespace: ${criteria.namespace.trim()}` });
  if (criteria.tier !== "all") {
    const tierLabel = CNV1_TIERS.find((tier) => tier.id === criteria.tier)?.label ?? criteria.tier;
    chips.push({ id: "search-tier", label: `Section: ${tierLabel}` });
  }
  if (criteria.labelSelector.trim()) {
    chips.push({ id: "search-label", label: `Label: ${criteria.labelSelector.trim()}` });
  }
  if (criteria.customQuery.trim()) {
    chips.push({ id: "search-custom-query", label: `Query: ${criteria.customQuery.trim()}` });
  }
  return chips;
}