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

/** Previous prototype drew 48 worker hulls. The explorer collapses that count instead of naming nodes we do not have. */
export const CNV1_SCALE_NODE_COUNT = 48;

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

export type Cnv1TierId = "external" | "gateway" | "transit" | "cluster" | "workload";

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
};

export const CNV1_TIERS: { id: Cnv1TierId; label: string }[] = [
  { id: "external", label: "External" },
  { id: "gateway", label: "Gateway routers" },
  { id: "transit", label: "Join and transit" },
  { id: "cluster", label: "Cluster routing" },
  { id: "workload", label: "Workload switches" },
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
