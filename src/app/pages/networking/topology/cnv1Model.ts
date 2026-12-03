/**
 * Logical objects from dlbewley/ovn-recon cnv-1.json (node cnv-1, generated 2026-08-29).
 * Port and NAT counts are the northbound row counts in that snapshot.
 * OVN replaces dashes with dots in object names. API names below are the CR names.
 * The snapshot has no NodeNetworkState, so physical NIC names are not included.
 */

export const CNV1_SNAPSHOT = {
  repoUrl: "https://github.com/dlbewley/ovn-recon",
  fileUrl: "https://github.com/dlbewley/ovn-recon/blob/main/cnv-1.json",
  nodeName: "cnv-1",
  generatedAt: "2026-08-29T14:44:58Z",
} as const;

export type Cnv1NodeRole = "worker" | "control-plane" | "storage";

export type Cnv1Node = {
  name: string;
  role: Cnv1NodeRole;
};

/** Named nodes in the tree. cnv-1 is the OVN snapshot. The other ten are examples so the tree is not a single node plus an unnamed remainder. */
export const CNV1_NODES: Cnv1Node[] = [
  { name: "cnv-1", role: "worker" },
  { name: "cnv-2", role: "worker" },
  { name: "cnv-3", role: "worker" },
  { name: "cnv-4", role: "worker" },
  { name: "worker-1", role: "worker" },
  { name: "ctrl-1", role: "control-plane" },
  { name: "ctrl-2", role: "control-plane" },
  { name: "ctrl-3", role: "control-plane" },
  { name: "store-1", role: "storage" },
  { name: "store-2", role: "storage" },
  { name: "store-3", role: "storage" },
];

export const CNV1_SCALE_NODE_COUNT = CNV1_NODES.length;

/** OVN Recon expands repeated node objects after this many distinct nodes. */
export const CNV1_AGGREGATE_PREVIEW_NODES = 4;

export type Cnv1NetworkKind = "default" | "CUDN" | "UDN";

export type Cnv1Topology = "Layer3" | "Layer2" | "Localnet";

export type Cnv1Network = {
  id: string;
  label: string;
  kind: Cnv1NetworkKind;
  topology: Cnv1Topology;
  namespace?: string;
  /** OVN object-name fragment after dash-to-dot mangling. */
  ovnFragment?: string;
};

export type Cnv1TierId = "external" | "gateway" | "transit" | "cluster" | "workload" | "connectivity";

export type Cnv1Card = {
  id: string;
  label: string;
  role: string;
  tier: Cnv1TierId;
  networkId: string;
  /** True when OVN-Kubernetes creates one of these per node. */
  perNode: boolean;
  portCount?: number;
  natCount?: number;
  detail: string;
  /** Set when a per-node template is shown for one node. */
  nodeName?: string;
  /** Addresses a user can search for. From the OVN recon gateway example. */
  addresses?: string[];
  /** Namespace for Kubernetes connectivity objects (Service, Route, policies). */
  namespace?: string;
  /** Kubernetes-style labels for connectivity objects (prototype metadata). */
  labels?: Record<string, string>;
};

export const CNV1_TIERS: { id: Cnv1TierId; label: string }[] = [
  { id: "external", label: "External" },
  { id: "gateway", label: "Gateway routers" },
  { id: "transit", label: "Join and transit" },
  { id: "cluster", label: "Cluster routing" },
  { id: "workload", label: "Workload switches" },
  { id: "connectivity", label: "Kubernetes resources" },
];

export const CNV1_NETWORKS: Cnv1Network[] = [
  {
    id: "default",
    label: "Cluster default",
    kind: "default",
    topology: "Layer3",
  },
  {
    id: "example-p-cudn",
    label: "example-p-cudn",
    kind: "CUDN",
    topology: "Layer2",
    ovnFragment: "example.p.cudn",
  },
  {
    id: "machinenet",
    label: "machinenet",
    kind: "CUDN",
    topology: "Localnet",
  },
  {
    id: "vlan-1924",
    label: "vlan-1924",
    kind: "CUDN",
    topology: "Localnet",
    ovnFragment: "vlan.1924",
  },
  {
    id: "example-l3-udn",
    label: "example-l3-udn",
    kind: "UDN",
    namespace: "demo-mirror",
    topology: "Layer3",
    ovnFragment: "demo.mirror_example.l3.udn",
  },
];

export const CNV1_CARDS: Cnv1Card[] = [
  {
    id: "ext_cnv-1",
    label: "ext_cnv-1",
    role: "External switch",
    tier: "external",
    networkId: "default",
    perNode: true,
    portCount: 2,
    addresses: ["192.168.4.72/24"],
    detail: "External switch on node cnv-1. The seam from the default network toward br-ex.",
  },
  {
    id: "GR_cnv-1",
    label: "GR_cnv-1",
    role: "Gateway router",
    tier: "gateway",
    networkId: "default",
    perNode: true,
    portCount: 2,
    natCount: 74,
    addresses: ["192.168.4.72", "10.131.0.0/23"],
    detail: "Per-node gateway router for the default cluster network. 74 NAT rules are on this router in the snapshot.",
  },
  {
    id: "join",
    label: "join",
    role: "Join switch",
    tier: "transit",
    networkId: "default",
    perNode: false,
    portCount: 2,
    addresses: ["100.64.0.0/16"],
    detail: "Join switch. Connects the gateway router to the cluster router inside the zone.",
  },
  {
    id: "transit_switch",
    label: "transit_switch",
    role: "Transit switch",
    tier: "transit",
    networkId: "default",
    perNode: false,
    portCount: 10,
    detail: "Transit switch. Geneve tunnels between zones. 10 ports in this snapshot.",
  },
  {
    id: "ovn_cluster_router",
    label: "ovn_cluster_router",
    role: "Cluster router",
    tier: "cluster",
    networkId: "default",
    perNode: false,
    portCount: 3,
    detail: "Distributed router for the default cluster network.",
  },
  {
    id: "switch-cnv-1",
    label: "cnv-1",
    role: "Node switch",
    tier: "workload",
    networkId: "default",
    perNode: true,
    portCount: 75,
    detail: "Workload switch for node cnv-1 on the default network. 75 logical switch ports. Individual ports stay off the graph.",
  },
  {
    id: "ext_cluster_udn_example.p.cudn_cnv-1",
    label: "ext_cluster_udn_example.p.cudn_cnv-1",
    role: "External switch",
    tier: "external",
    networkId: "example-p-cudn",
    perNode: true,
    portCount: 2,
    detail: "External switch for ClusterUserDefinedNetwork example-p-cudn on node cnv-1.",
  },
  {
    id: "GR_cluster_udn_example.p.cudn_cnv-1",
    label: "GR_cluster_udn_example.p.cudn_cnv-1",
    role: "Gateway router",
    tier: "gateway",
    networkId: "example-p-cudn",
    perNode: true,
    portCount: 2,
    natCount: 2,
    detail: "Gateway router for example-p-cudn on node cnv-1. 2 NAT rules.",
  },
  {
    id: "cluster_udn_example.p.cudn_transit_router",
    label: "cluster_udn_example.p.cudn_transit_router",
    role: "Transit router",
    tier: "cluster",
    networkId: "example-p-cudn",
    perNode: false,
    portCount: 11,
    natCount: 1,
    detail: "Layer2 transit router for example-p-cudn. 11 router ports and 1 NAT rule.",
  },
  {
    id: "cluster_udn_example.p.cudn_ovn_layer2_switch",
    label: "cluster_udn_example.p.cudn_ovn_layer2_switch",
    role: "Layer2 switch",
    tier: "workload",
    networkId: "example-p-cudn",
    perNode: false,
    portCount: 2,
    detail: "Cluster-wide Layer2 workload switch for example-p-cudn. Shared by nodes. 2 ports in this snapshot.",
  },
  {
    id: "cluster_udn_machinenet_ovn_localnet_switch",
    label: "cluster_udn_machinenet_ovn_localnet_switch",
    role: "Localnet switch",
    tier: "workload",
    networkId: "machinenet",
    perNode: false,
    portCount: 1,
    detail: "Localnet switch for ClusterUserDefinedNetwork machinenet. The bridge mapping for its localnet port is not in this snapshot.",
  },
  {
    id: "cluster_udn_vlan.1924_ovn_localnet_switch",
    label: "cluster_udn_vlan.1924_ovn_localnet_switch",
    role: "Localnet switch",
    tier: "workload",
    networkId: "vlan-1924",
    perNode: false,
    portCount: 1,
    detail: "Localnet switch for ClusterUserDefinedNetwork vlan-1924. The bridge mapping for its localnet port is not in this snapshot.",
  },
  {
    id: "demo.mirror_example.l3.udn_ovn_cluster_router",
    label: "demo.mirror_example.l3.udn_ovn_cluster_router",
    role: "Cluster router",
    tier: "cluster",
    networkId: "example-l3-udn",
    perNode: false,
    portCount: 2,
    detail: "Cluster router for UserDefinedNetwork example-l3-udn in namespace demo-mirror.",
  },
  {
    id: "demo.mirror_example.l3.udn_transit_switch",
    label: "demo.mirror_example.l3.udn_transit_switch",
    role: "Transit switch",
    tier: "transit",
    networkId: "example-l3-udn",
    perNode: false,
    portCount: 10,
    detail: "Transit switch for example-l3-udn. 10 ports in this snapshot.",
  },
  {
    id: "demo.mirror_example.l3.udn_cnv-1",
    label: "demo.mirror_example.l3.udn_cnv-1",
    role: "Node switch",
    tier: "workload",
    networkId: "example-l3-udn",
    perNode: true,
    portCount: 1,
    detail: "Workload switch for example-l3-udn on node cnv-1. 1 logical switch port.",
  },
];

/** Chassis objects OVN-Kubernetes always creates. Names of the physical NICs behind them are not in cnv-1.json. */
export const CNV1_CHASSIS = [
  {
    id: "br-ex",
    label: "br-ex",
    detail: "OVS external bridge. The uplink interface name is not in the cnv-1 snapshot.",
  },
  {
    id: "br-int",
    label: "br-int",
    detail: "OVS integration bridge for the node.",
  },
  {
    id: "ovn-k8s-mp0",
    label: "ovn-k8s-mp0",
    detail: "OVN-Kubernetes management port on br-int.",
  },
] as const;

export function networkById(id: string): Cnv1Network | undefined {
  return CNV1_NETWORKS.find((network) => network.id === id);
}

export function cardsForNetwork(networkId: string | null): Cnv1Card[] {
  if (!networkId) return CNV1_CARDS;
  return CNV1_CARDS.filter((card) => card.networkId === networkId);
}

export function nodeByName(name: string): Cnv1Node | undefined {
  return CNV1_NODES.find((node) => node.name === name);
}

/** Copy a per-node template onto one named node. Shared objects stay as they are. */
export function cardForNode(card: Cnv1Card, nodeName: string): Cnv1Card {
  if (!card.perNode) return card;
  return {
    ...card,
    id: `${card.id}@${nodeName}`,
    label: card.label.split("cnv-1").join(nodeName),
    detail: card.detail.split("cnv-1").join(nodeName),
    nodeName,
  };
}

export type Cnv1PhysicalLane = "interfaces" | "bridges" | "networks";

export type Cnv1PhysicalItem = {
  id: string;
  label: string;
  kind: string;
  lane: Cnv1PhysicalLane;
  nodeName: string;
  detail: string;
  configuredBy: string;
  networkId?: string;
};

export const PHYSICAL_LANES: { id: Cnv1PhysicalLane; label: string }[] = [
  { id: "interfaces", label: "Physical interfaces" },
  { id: "bridges", label: "Bridges" },
  { id: "networks", label: "Networks" },
];

/** Chassis names OVN-Kubernetes creates. NIC names stay off this graph until NodeNetworkState is available. */
export function physicalItemsForNode(nodeName: string, extraNetworks: Cnv1Network[] = []): Cnv1PhysicalItem[] {
  const networksOnNode = [...CNV1_NETWORKS, ...extraNetworks];
  return [
    {
      id: `${nodeName}:br-ex`,
      label: "br-ex",
      kind: "External bridge",
      lane: "bridges",
      nodeName,
      detail: `External OVS bridge on ${nodeName}.`,
      configuredBy: "OVN-Kubernetes",
    },
    {
      id: `${nodeName}:br-int`,
      label: "br-int",
      kind: "Integration bridge",
      lane: "bridges",
      nodeName,
      detail: `OVN integration bridge on ${nodeName}.`,
      configuredBy: "OVN-Kubernetes",
    },
    {
      id: `${nodeName}:ovn-k8s-mp0`,
      label: "ovn-k8s-mp0",
      kind: "Management port",
      lane: "bridges",
      nodeName,
      detail: `OVN-Kubernetes management port on br-int for ${nodeName}.`,
      configuredBy: "OVN-Kubernetes",
    },
    ...networksOnNode.map((network) => ({
      id: `${nodeName}:${network.id}`,
      label: network.label,
      kind: network.kind === "default" ? "Network" : network.kind,
      lane: "networks" as const,
      nodeName,
      detail:
        network.topology === "Localnet"
          ? `${network.label} is a localnet network on ${nodeName}.`
          : `${network.label} is attached on ${nodeName}.`,
      configuredBy: network.kind === "default" ? "OVN-Kubernetes" : `${network.kind} ${network.label}`,
      networkId: network.id,
    })),
  ];
}
