import type { Cnv1Network, Cnv1Topology } from "./cnv1Model";
import type { UdnRecord } from "../networkingMockData";

export function sessionNetworkId(record: UdnRecord): string {
  return `session:${record.kind}:${record.name}`;
}

export function isSessionNetworkId(id: string): boolean {
  return id.startsWith("session:");
}

function toTopology(value: string): Cnv1Topology {
  if (value === "Layer2" || value === "Localnet") return value;
  return "Layer3";
}

/** Map a live UDN/CUDN record into an explorer network row (session ladder uses topologyDynamicNetwork). */
export function udnRecordToExplorerNetwork(record: UdnRecord): Cnv1Network {
  return {
    id: sessionNetworkId(record),
    label: record.name,
    kind: record.kind === "CUDN" ? "CUDN" : "UDN",
    topology: toTopology(record.topology),
    namespace: record.namespace,
  };
}

export function applySnapshotNetworkPatch(network: Cnv1Network, patch: UdnRecord): Cnv1Network {
  return {
    ...network,
    label: patch.name,
    topology: toTopology(patch.topology),
    namespace: patch.namespace ?? network.namespace,
  };
}