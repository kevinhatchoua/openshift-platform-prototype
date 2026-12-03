import { CNV1_TIERS, type Cnv1Card, type Cnv1Network, type Cnv1TierId } from "./cnv1Model";

export type TopologySearchCriteria = {
  text: string;
  role: string;
  namespace: string;
  tier: Cnv1TierId | "all";
};

export function emptyTopologySearchCriteria(): TopologySearchCriteria {
  return { text: "", role: "", namespace: "", tier: "all" };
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
    criteria.tier !== "all"
  );
}

function cardHaystack(card: Cnv1Card, network: Cnv1Network | undefined): string {
  return [card.label, card.role, card.detail, card.nodeName, network?.label, ...(card.addresses ?? [])]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

/** Text and advanced fields compose with AND; toolbar network/node/resource filters are applied separately. */
export function cardMatchesTopologySearch(
  card: Cnv1Card,
  network: Cnv1Network,
  criteria: TopologySearchCriteria,
  resolveNetwork: (id: string) => Cnv1Network | undefined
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
  return chips;
}