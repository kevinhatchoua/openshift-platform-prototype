import { cardsForNetwork, CNV1_NODES, type Cnv1Card, type Cnv1Network } from "./cnv1Model";
import type { UdnRecord } from "../networkingMockData";
import { sessionNetworkId, udnRecordToExplorerNetwork } from "./topologySessionOverlay";

function dots(name: string): string {
  return name.replace(/-/g, ".");
}

function ovnFragment(record: UdnRecord): string {
  if (record.kind === "CUDN") return `cluster_udn_${dots(record.name)}`;
  const ns = record.namespace ?? "project";
  return `${dots(ns)}_${dots(record.name)}.l3.udn`;
}

/** Synthetic OVN ladder for UDN/CUDN created in this browser session (not the cnv-1 capture). */
export function buildCardsForSessionNetwork(record: UdnRecord, networkId: string): Cnv1Card[] {
  const fragment = ovnFragment(record);
  const templateNode = CNV1_NODES[0].name;

  if (record.topology === "Localnet") {
    return [
      {
        id: `${fragment}_ovn_localnet_switch`,
        label: `${fragment}_ovn_localnet_switch`,
        role: "Localnet switch",
        tier: "workload",
        networkId,
        perNode: false,
        portCount: 1,
        detail: `Localnet switch for ${record.name}. OVN object names are illustrative for networks created in this session.`,
      },
    ];
  }

  if (record.kind === "CUDN" && record.topology === "Layer2") {
    return [
      {
        id: `ext_${fragment}_${templateNode}`,
        label: `ext_${fragment}_${templateNode}`,
        role: "External switch",
        tier: "external",
        networkId,
        perNode: true,
        portCount: 2,
        detail: `External switch for ${record.name}.`,
      },
      {
        id: `GR_${fragment}_${templateNode}`,
        label: `GR_${fragment}_${templateNode}`,
        role: "Gateway router",
        tier: "gateway",
        networkId,
        perNode: true,
        portCount: 2,
        natCount: 1,
        detail: `Gateway router for ${record.name}.`,
      },
      {
        id: `${fragment}_transit_router`,
        label: `${fragment}_transit_router`,
        role: "Transit router",
        tier: "cluster",
        networkId,
        perNode: false,
        portCount: 2,
        detail: `Transit router for ${record.name}.`,
      },
      {
        id: `${fragment}_ovn_layer2_switch`,
        label: `${fragment}_ovn_layer2_switch`,
        role: "Layer2 switch",
        tier: "workload",
        networkId,
        perNode: false,
        portCount: 1,
        detail: `Layer2 switch for ${record.name}.`,
      },
    ];
  }

  return [
    {
      id: `${fragment}_transit_switch`,
      label: `${fragment}_transit_switch`,
      role: "Transit switch",
      tier: "transit",
      networkId,
      perNode: false,
      portCount: 2,
      detail: `Transit switch for ${record.name}.`,
    },
    {
      id: `${fragment}_ovn_cluster_router`,
      label: `${fragment}_ovn_cluster_router`,
      role: "Cluster router",
      tier: "cluster",
      networkId,
      perNode: false,
      portCount: 2,
      detail: `Cluster router for ${record.name}.`,
    },
    {
      id: `${fragment}_${templateNode}`,
      label: `${fragment}_${templateNode}`,
      role: "Node switch",
      tier: "workload",
      networkId,
      perNode: true,
      portCount: 1,
      detail: `Node switch for ${record.name}.`,
    },
  ];
}

export function buildSessionNetworkAssets(records: UdnRecord[]): {
  networks: Cnv1Network[];
  cardsByNetworkId: Map<string, Cnv1Card[]>;
} {
  const cardsByNetworkId = new Map<string, Cnv1Card[]>();
  const networks: Cnv1Network[] = [];
  records.forEach((record) => {
    const network = udnRecordToExplorerNetwork(record);
    networks.push(network);
    cardsByNetworkId.set(sessionNetworkId(record), buildCardsForSessionNetwork(record, network.id));
  });
  return { networks, cardsByNetworkId };
}

export type CardsForNetwork = (networkId: string) => Cnv1Card[];

export function mergeCardsResolver(cardsByNetworkId: Map<string, Cnv1Card[]>): CardsForNetwork {
  return (networkId: string) => cardsByNetworkId.get(networkId) ?? cardsForNetwork(networkId);
}