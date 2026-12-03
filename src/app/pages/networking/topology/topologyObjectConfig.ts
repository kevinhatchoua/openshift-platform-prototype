import { CNV1_SNAPSHOT, type Cnv1Card, type Cnv1Network, type Cnv1PhysicalItem } from "./cnv1Model";
import type { UdnRecord } from "../networkingMockData";
import { isSessionNetworkId } from "./topologySessionOverlay";

export function ovnObjectKind(role: string): string {
  if (role.toLowerCase().includes("router")) return "Logical router";
  return "Logical switch";
}

export function kubernetesOwner(network: Cnv1Network | undefined): string {
  if (!network) return "Unknown";
  if (network.kind === "default") return "Cluster default (no UserDefinedNetwork CR)";
  if (network.kind === "CUDN") return `ClusterUserDefinedNetwork / ${network.label}`;
  return `UserDefinedNetwork / ${network.namespace ?? "—"} / ${network.label}`;
}

export function snapshotProvenance(networkId: string): string {
  if (isSessionNetworkId(networkId)) {
    return "Synthetic OVN ladder for resources created in this session (not in the cnv-1 northbound capture).";
  }
  return `Northbound row from ${CNV1_SNAPSHOT.repoUrl} snapshot on ${CNV1_SNAPSHOT.nodeName} (${CNV1_SNAPSHOT.generatedAt}).`;
}

export function chassisBinding(card: Cnv1Card, network: Cnv1Network | undefined): string {
  if (card.nodeName) return `${card.nodeName} zone`;
  if (card.perNode) return "One OVN zone per node (collapse to expand)";
  return network?.kind === "default" ? "cnv-1 zone (snapshot node)" : "Cluster zone";
}

export function networkMtu(record: UdnRecord | undefined, network: Cnv1Network | undefined): string {
  if (record?.mtu) return record.mtu;
  if (network?.topology === "Localnet") return "Host NIC MTU (from NodeNetworkState when available)";
  if (network?.kind === "default") return "1500";
  return "From UserDefinedNetwork CR (see network list)";
}

export function physicalConfigRows(
  item: Cnv1PhysicalItem,
  network: Cnv1Network | undefined,
  record: UdnRecord | undefined
): { term: string; description: string }[] {
  const rows: { term: string; description: string }[] = [
    { term: "Node", description: item.nodeName },
    { term: "Object on node", description: `${item.kind} · ${item.label}` },
    { term: "Configured by", description: item.configuredBy },
  ];
  if (item.lane === "bridges") {
    rows.push(
      { term: "OVN integration", description: "Created by ovnkube on the node; not editable from this ladder." },
      {
        term: "Host mapping",
        description:
          "Kernel interface names come from NodeNetworkState. The cnv-1 capture does not include NMState, so NIC names are hidden in this prototype.",
      }
    );
  }
  if (item.lane === "networks" && network) {
    rows.push(
      { term: "Logical network", description: `${network.label} · ${network.topology}` },
      { term: "Kubernetes owner", description: kubernetesOwner(network) },
      { term: "MTU", description: networkMtu(record, network) }
    );
    if (record?.description) {
      rows.push({ term: "Subnet / notes", description: record.description });
    }
    rows.push({ term: "OVN scope", description: snapshotProvenance(network.id) });
  }
  return rows;
}

export function logicalObjectConfigRows(
  card: Cnv1Card,
  network: Cnv1Network | undefined,
  record: UdnRecord | undefined
): { term: string; description: string }[] {
  return [
    { term: "Northbound name", description: card.label },
    { term: "OVN type", description: ovnObjectKind(card.role) },
    { term: "Tier", description: card.role },
    { term: "Managed by", description: "OVN-Kubernetes" },
    { term: "Kubernetes owner", description: kubernetesOwner(network) },
    { term: "Chassis / zone", description: chassisBinding(card, network) },
    { term: "MTU", description: networkMtu(record, network) },
    {
      term: "Port bindings",
      description:
        card.portCount !== undefined
          ? `${card.portCount} northbound ${card.portCount === 1 ? "port" : "ports"} (see Ports tab)`
          : "Not in snapshot",
    },
    ...(card.natCount !== undefined
      ? [{ term: "NAT rules", description: `${card.natCount} (see Services tab)` }]
      : []),
    { term: "Scope", description: card.perNode ? "One per node" : "Shared across nodes" },
    { term: "Provenance", description: snapshotProvenance(card.networkId) },
  ];
}