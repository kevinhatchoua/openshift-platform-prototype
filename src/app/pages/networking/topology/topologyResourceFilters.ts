import { PHASE1_NETWORK_CONFIG_ITEMS } from "../networkingCreateModals";
import type { Cnv1Card, Cnv1Network } from "./cnv1Model";

export type TopologyPhase1ResourceFilter = (typeof PHASE1_NETWORK_CONFIG_ITEMS)[number]["id"];

/** Matches Create phase-1 network configuration resources (not Service, Route, or policy types). */
export type TopologyResourceFilter = "all" | TopologyPhase1ResourceFilter;

export const TOPOLOGY_RESOURCE_FILTER_OPTIONS: { id: TopologyResourceFilter; label: string }[] = [
  { id: "all", label: "All resource types" },
  ...PHASE1_NETWORK_CONFIG_ITEMS,
];

export function isTopologyResourceFilter(value: unknown): value is TopologyResourceFilter {
  if (value === "all") return true;
  return typeof value === "string" && TOPOLOGY_RESOURCE_FILTER_OPTIONS.some((opt) => opt.id === value);
}

export function resourceFilterLabel(filter: TopologyResourceFilter): string {
  return TOPOLOGY_RESOURCE_FILTER_OPTIONS.find((opt) => opt.id === filter)?.label ?? "All resource types";
}

export function networkMatchesResourceFilter(network: Cnv1Network, filter: TopologyResourceFilter): boolean {
  if (filter === "all") return true;
  if (filter === "user-defined-network") return network.kind === "UDN";
  if (filter === "cluster-user-defined-network") return network.kind === "CUDN";
  if (filter === "network-attachment-definition") return network.topology === "Localnet";
  if (filter === "node-network-configuration" || filter === "node-network-configuration-policy") {
    return network.kind === "default";
  }
  return true;
}

export function networksForResourceFilter(networks: Cnv1Network[], filter: TopologyResourceFilter): Cnv1Network[] {
  if (filter === "all") return networks;
  return networks.filter((network) => networkMatchesResourceFilter(network, filter));
}

/** Primary Create resource type for a network column (when not "all"). */
export function resourceFilterForNetwork(network: Cnv1Network): TopologyResourceFilter | null {
  if (network.kind === "UDN") return "user-defined-network";
  if (network.kind === "CUDN" && network.topology === "Localnet") return "network-attachment-definition";
  if (network.kind === "CUDN") return "cluster-user-defined-network";
  if (network.kind === "default") return "node-network-configuration";
  return null;
}

export function resourceFilterConflictsWithNetwork(
  resourceFilter: TopologyResourceFilter,
  network: Cnv1Network
): boolean {
  if (resourceFilter === "all") return false;
  return !networkMatchesResourceFilter(network, resourceFilter);
}

/** After the user picks a network scope, align resource type when it would not match. */
export function applyNetworkFilterToResourceFilter(
  networkFilter: string,
  resourceFilter: TopologyResourceFilter,
  resolveNetwork: (id: string) => Cnv1Network | undefined
): TopologyResourceFilter {
  if (networkFilter === "all") return resourceFilter;
  const network = resolveNetwork(networkFilter);
  if (!network) return resourceFilter;
  const suggested = resourceFilterForNetwork(network);
  if (resourceFilter === "all") {
    return suggested ?? resourceFilter;
  }
  if (resourceFilterConflictsWithNetwork(resourceFilter, network)) {
    return suggested ?? "all";
  }
  return resourceFilter;
}

/** After the user picks a resource type, drop a conflicting network scope. */
export function applyResourceFilterToNetworkFilter(
  resourceFilter: TopologyResourceFilter,
  networkFilter: string,
  resolveNetwork: (id: string) => Cnv1Network | undefined
): string {
  if (networkFilter === "all" || resourceFilter === "all") return networkFilter;
  const network = resolveNetwork(networkFilter);
  if (!network || resourceFilterConflictsWithNetwork(resourceFilter, network)) return "all";
  return networkFilter;
}

export function cardMatchesResourceFilter(card: Cnv1Card, network: Cnv1Network, filter: TopologyResourceFilter): boolean {
  if (filter === "all") return true;
  if (card.tier === "connectivity") return false;
  switch (filter) {
    case "user-defined-network":
      return network.kind === "UDN";
    case "cluster-user-defined-network":
      return network.kind === "CUDN";
    case "network-attachment-definition":
      return network.topology === "Localnet";
    case "node-network-configuration":
      return network.kind === "default";
    case "node-network-configuration-policy":
      return network.kind === "default" && (card.tier === "workload" || card.tier === "external" || card.tier === "gateway");
    default:
      return true;
  }
}