import { useMemo, useState, type MouseEvent } from "react";
import {
  Alert,
  Button,
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  Flex,
  Label,
  Modal,
  ModalBody,
  ModalHeader,
  Switch,
  Tab,
  Tabs,
  TabTitleText,
  TreeView,
  type TreeViewDataItem,
} from "@patternfly/react-core";
import ClusterIcon from "@patternfly/react-icons/dist/esm/icons/cluster-icon";
import NetworkIcon from "@patternfly/react-icons/dist/esm/icons/network-icon";
import ServerIcon from "@patternfly/react-icons/dist/esm/icons/server-icon";
import NmStateCapabilityInlineAlert from "../NmStateCapabilityInlineAlert";
import { useNmStateDependencyBlocked } from "../useNmStateDependencyBlocked";
import {
  CNV1_CHASSIS,
  CNV1_NETWORKS,
  CNV1_SCALE_NODE_COUNT,
  CNV1_SNAPSHOT,
  CNV1_TIERS,
  cardsForNetwork,
  networkById,
  type Cnv1Card,
  type Cnv1Network,
  type Cnv1TierId,
} from "./cnv1Model";
import "./topologyExplorer.css";
import type { TopologyEditorSession } from "../topologyEditor";

function editorFromNetwork(network: Cnv1Network): TopologyEditorSession | null {
  if (network.kind === "UDN") {
    return {
      kind: "user-defined-network",
      mode: "edit",
      initialName: network.label,
      initialNamespace: network.namespace,
    };
  }
  if (network.kind === "CUDN") {
    return { kind: "cluster-user-defined-network", mode: "edit", initialName: network.label };
  }
  return null;
}

type ExplorerSelection =
  | { type: "cluster" }
  | { type: "network"; networkId: string }
  | { type: "node" }
  | { type: "other" };

const MODAL_TITLE_ID = "cnv1-ladder-card-title";
const OTHER_NODE_COUNT = CNV1_SCALE_NODE_COUNT - 1;

function findTreeItems(items: TreeViewDataItem[], ids: string[]): TreeViewDataItem[] {
  const found: TreeViewDataItem[] = [];
  items.forEach((item) => {
    if (item.id && ids.includes(String(item.id))) found.push(item);
    if (item.children) found.push(...findTreeItems(item.children, ids));
  });
  return found;
}

function aggregateKey(networkId: string, tier: Cnv1TierId) {
  return `${networkId}:${tier}`;
}

export default function TopologyExplorer({
  guard,
  onEditNetwork,
}: {
  /** Run an action now, or after the open editor is closed. */
  guard?: (action: () => void) => void;
  onEditNetwork?: (session: TopologyEditorSession) => void;
}) {
  const run = (action: () => void) => {
    if (guard) guard(action);
    else action();
  };
  const nmstateBlocked = useNmStateDependencyBlocked();
  const [selection, setSelection] = useState<ExplorerSelection>({ type: "cluster" });
  const [collapseRepeats, setCollapseRepeats] = useState(true);
  const [expandedAggregates, setExpandedAggregates] = useState<Set<string>>(() => new Set());
  const [nodeTab, setNodeTab] = useState("physical");
  const [openCard, setOpenCard] = useState<Cnv1Card | null>(null);

  const activeNetworkId = selection.type === "network" ? selection.networkId : null;
  const showNode = selection.type === "node";
  const collapseActive = selection.type === "other" || (collapseRepeats && !showNode);

  const treeData = useMemo((): TreeViewDataItem[] => {
    const networkChildren: TreeViewDataItem[] = CNV1_NETWORKS.map((network) => ({
      id: `network:${network.id}`,
      name: network.label,
      icon: <NetworkIcon />,
    }));
    const nodeChildren: TreeViewDataItem[] = [
      { id: "node:cnv-1", name: CNV1_SNAPSHOT.nodeName, icon: <ServerIcon /> },
    ];
    if (collapseRepeats) {
      nodeChildren.push({
        id: "node:other",
        name: `${OTHER_NODE_COUNT} other nodes (not in snapshot)`,
        icon: <ServerIcon />,
      });
    }
    return [
      {
        id: "cluster",
        name: "Cluster",
        icon: <ClusterIcon />,
        defaultExpanded: true,
        children: [
          {
            id: "folder-networks",
            name: "Networks",
            defaultExpanded: true,
            children: networkChildren,
          },
          {
            id: "folder-nodes",
            name: "Nodes",
            defaultExpanded: true,
            children: nodeChildren,
          },
        ],
      },
    ];
  }, [collapseRepeats]);

  const activeIds = useMemo(() => {
    if (selection.type === "cluster") return ["cluster"];
    if (selection.type === "network") return [`network:${selection.networkId}`];
    if (selection.type === "other") return ["node:other"];
    return ["node:cnv-1"];
  }, [selection]);

  const activeItems = useMemo(
    () => findTreeItems(treeData, activeIds),
    [treeData, activeIds]
  );

  const visibleNetworks = activeNetworkId
    ? CNV1_NETWORKS.filter((network) => network.id === activeNetworkId)
    : CNV1_NETWORKS;

  const onTreeSelect = (_event: MouseEvent, item: TreeViewDataItem) => {
    const id = String(item.id ?? "");
    const apply = (next: ExplorerSelection, tab?: string) => {
      run(() => {
        setSelection(next);
        if (tab) setNodeTab(tab);
        if (next.type === "other") setCollapseRepeats(true);
      });
    };
    if (id === "cluster") {
      apply({ type: "cluster" });
      return;
    }
    if (id.startsWith("network:")) {
      apply({ type: "network", networkId: id.slice("network:".length) });
      return;
    }
    if (id === "node:cnv-1") {
      apply({ type: "node" }, "physical");
      return;
    }
    if (id === "node:other") {
      apply({ type: "other" });
    }
  };

  const toggleAggregate = (key: string) => {
    setExpandedAggregates((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const heading =
    selection.type === "node"
      ? `Node ${CNV1_SNAPSHOT.nodeName}`
        : selection.type === "network"
          ? (networkById(selection.networkId)?.label ?? "Network")
          : selection.type === "other"
            ? "Other nodes"
            : "Cluster logical topology";

  return (
    <div className="ocs-topo-explorer">
      <aside className="ocs-topo-explorer__tree" aria-label="Cluster, networks, and nodes">
        <TreeView hasGuides hasSelectableNodes data={treeData} activeItems={activeItems} onSelect={onTreeSelect} />
      </aside>
      <div className="ocs-topo-explorer__main">
        <Flex
          className="ocs-topo-explorer__toolbar"
          alignItems={{ default: "alignItemsCenter" }}
          justifyContent={{ default: "justifyContentSpaceBetween" }}
          flexWrap={{ default: "wrap" }}
          gap={{ default: "gapMd" }}
        >
          <Flex direction={{ default: "column" }} gap={{ default: "gapSm" }}>
            <h2 className="ocs-topo-explorer__heading">{heading}</h2>
            <p className="ocs-topo-explorer__source">
              Objects from{" "}
              <a href={CNV1_SNAPSHOT.fileUrl} target="_blank" rel="noreferrer">
                ovn-recon cnv-1.json
              </a>{" "}
              ({CNV1_SNAPSHOT.nodeName}, {CNV1_SNAPSHOT.generatedAt}). Repeated node objects collapse after four copies.
              This capture has one node, so the other {OTHER_NODE_COUNT} copies in the scale chip have no names.
            </p>
          </Flex>
          <Switch
            id="cnv1-collapse-repeats"
            label="Collapse repeated node objects"
            isChecked={collapseRepeats}
            onChange={(_event, checked) => {
              setCollapseRepeats(checked);
              if (!checked) setSelection((current) => (current.type === "other" ? { type: "cluster" } : current));
            }}
          />
        </Flex>

        {showNode ? (
          <NodeView
            nmstateBlocked={nmstateBlocked}
            nodeTab={nodeTab}
            onTabChange={setNodeTab}
            collapseActive={false}
            expandedAggregates={expandedAggregates}
            onToggleAggregate={toggleAggregate}
            onOpenCard={(card) => run(() => setOpenCard(card))}
            onEditNetwork={onEditNetwork ? (session) => run(() => onEditNetwork(session)) : undefined}
          />
        ) : (
          <Ladder
            networks={visibleNetworks}
            collapseActive={collapseActive}
            expandedAggregates={expandedAggregates}
            onToggleAggregate={toggleAggregate}
            onOpenCard={(card) => run(() => setOpenCard(card))}
            onEditNetwork={onEditNetwork ? (session) => run(() => onEditNetwork(session)) : undefined}
          />
        )}
      </div>
      <Modal
        isOpen={openCard !== null}
        onClose={() => setOpenCard(null)}
        variant="medium"
        aria-labelledby={MODAL_TITLE_ID}
      >
        {openCard ? (
          <>
            <ModalHeader title={openCard.label} labelId={MODAL_TITLE_ID} />
            <ModalBody>
              <CardFacts
                card={openCard}
                onEdit={
                  onEditNetwork
                    ? () => {
                        const network = networkById(openCard.networkId);
                        const session = network ? editorFromNetwork(network) : null;
                        if (!session) return;
                        setOpenCard(null);
                        run(() => onEditNetwork(session));
                      }
                    : undefined
                }
              />
            </ModalBody>
          </>
        ) : null}
      </Modal>
    </div>
  );
}

function NodeView({
  nmstateBlocked,
  nodeTab,
  onTabChange,
  collapseActive,
  expandedAggregates,
  onToggleAggregate,
  onOpenCard,
  onEditNetwork,
}: {
  nmstateBlocked: boolean;
  nodeTab: string;
  onTabChange: (tab: string) => void;
  collapseActive: boolean;
  expandedAggregates: Set<string>;
  onToggleAggregate: (key: string) => void;
  onOpenCard: (card: Cnv1Card) => void;
  onEditNetwork?: (session: TopologyEditorSession) => void;
}) {
  return (
    <div className="ocs-topo-explorer__node">
      <Tabs activeKey={nodeTab} onSelect={(_event, key) => onTabChange(String(key))} aria-label="Node views">
        <Tab eventKey="physical" title={<TabTitleText>Physical</TabTitleText>}>
          <div className="ocs-topo-explorer__node-body">
            {nmstateBlocked ? (
              <NmStateCapabilityInlineAlert actionLabel="read NodeNetworkState for this node" />
            ) : (
              <Alert isInline variant="info" title="NodeNetworkState is not in this snapshot">
                cnv-1.json is an OVN northbound capture. It does not include interface, bond, or VLAN names. The bridges
                below are the OVN-Kubernetes chassis set. Their uplinks are not named here.
              </Alert>
            )}
            <ul className="ocs-topo-explorer__chassis">
              {CNV1_CHASSIS.map((item) => (
                <li key={item.id}>
                  <span className="ocs-topo-explorer__chassis-name">{item.label}</span>
                  <span>{item.detail}</span>
                </li>
              ))}
            </ul>
          </div>
        </Tab>
        <Tab eventKey="logical" title={<TabTitleText>Logical</TabTitleText>}>
          <Ladder
            networks={CNV1_NETWORKS}
            collapseActive={collapseActive}
            expandedAggregates={expandedAggregates}
            onToggleAggregate={onToggleAggregate}
            onOpenCard={onOpenCard}
            onEditNetwork={onEditNetwork}
          />
        </Tab>
      </Tabs>
    </div>
  );
}

function Ladder({
  networks,
  collapseActive,
  expandedAggregates,
  onToggleAggregate,
  onOpenCard,
  onEditNetwork,
}: {
  networks: typeof CNV1_NETWORKS;
  collapseActive: boolean;
  expandedAggregates: Set<string>;
  onToggleAggregate: (key: string) => void;
  onOpenCard: (card: Cnv1Card) => void;
  onEditNetwork?: (session: TopologyEditorSession) => void;
}) {
  return (
    <div
      className="ocs-topo-explorer__ladder"
      style={{ ["--ocs-topo-bands" as string]: networks.length }}
      role="table"
      aria-label="Logical topology ladder"
    >
      <div className="ocs-topo-explorer__corner" role="columnheader" />
      {networks.map((network) => (
        <div key={network.id} className="ocs-topo-explorer__band" role="columnheader">
          <span>{network.label}</span>
          <Label isCompact color={network.kind === "UDN" ? "teal" : network.kind === "CUDN" ? "purple" : "grey"}>
            {network.kind === "default" ? network.topology : `${network.kind} · ${network.topology}`}
          </Label>
          {onEditNetwork && editorFromNetwork(network) ? (
            <Button
              variant="link"
              isInline
              onClick={() => {
                const session = editorFromNetwork(network);
                if (session) onEditNetwork(session);
              }}
            >
              Edit
            </Button>
          ) : null}
          {network.namespace ? <span className="ocs-topo-explorer__ns">{network.namespace}</span> : null}
        </div>
      ))}
      {CNV1_TIERS.map((tier) => (
        <TierRow
          key={tier.id}
          tierId={tier.id}
          tierLabel={tier.label}
          networks={networks}
          collapseActive={collapseActive}
          expandedAggregates={expandedAggregates}
          onToggleAggregate={onToggleAggregate}
          onOpenCard={onOpenCard}
        />
      ))}
    </div>
  );
}

function TierRow({
  tierId,
  tierLabel,
  networks,
  collapseActive,
  expandedAggregates,
  onToggleAggregate,
  onOpenCard,
}: {
  tierId: Cnv1TierId;
  tierLabel: string;
  networks: typeof CNV1_NETWORKS;
  collapseActive: boolean;
  expandedAggregates: Set<string>;
  onToggleAggregate: (key: string) => void;
  onOpenCard: (card: Cnv1Card) => void;
}) {
  return (
    <>
      <div className="ocs-topo-explorer__tier" role="rowheader">
        {tierLabel}
      </div>
      {networks.map((network) => {
        const cards = cardsForNetwork(network.id).filter((card) => card.tier === tierId);
        const key = aggregateKey(network.id, tierId);
        const perNode = cards.filter((card) => card.perNode);
        const shared = cards.filter((card) => !card.perNode);
        const collapsed = collapseActive && perNode.length > 0 && !expandedAggregates.has(key);
        return (
          <div key={network.id} className="ocs-topo-explorer__cell" role="cell">
            {collapsed ? (
              <button type="button" className="ocs-topo-explorer__chip" onClick={() => onToggleAggregate(key)}>
                {CNV1_SCALE_NODE_COUNT} × {perNode[0].role}
              </button>
            ) : (
              perNode.map((card) => <CardButton key={card.id} card={card} onOpen={onOpenCard} />)
            )}
            {!collapsed && collapseActive && perNode.length > 0 ? (
              <button type="button" className="ocs-topo-explorer__collapse" onClick={() => onToggleAggregate(key)}>
                Collapse
              </button>
            ) : null}
            {!collapsed && collapseActive && perNode.length > 0 ? (
              <p className="ocs-topo-explorer__unnamed">
                {OTHER_NODE_COUNT} other copies are not in the snapshot.
              </p>
            ) : null}
            {shared.map((card) => (
              <CardButton key={card.id} card={card} onOpen={onOpenCard} />
            ))}
          </div>
        );
      })}
    </>
  );
}

function CardButton({ card, onOpen }: { card: Cnv1Card; onOpen: (card: Cnv1Card) => void }) {
  return (
    <button type="button" className="ocs-topo-explorer__card" onClick={() => onOpen(card)}>
      <span className="ocs-topo-explorer__card-role">{card.role}</span>
      <span className="ocs-topo-explorer__card-label">{card.label}</span>
      <span className="ocs-topo-explorer__card-meta">
        {card.portCount !== undefined ? `${card.portCount} ${card.portCount === 1 ? "port" : "ports"}` : null}
        {card.portCount !== undefined && card.natCount !== undefined ? " · " : null}
        {card.natCount !== undefined ? `${card.natCount} NAT` : null}
      </span>
    </button>
  );
}

function CardFacts({ card, onEdit }: { card: Cnv1Card; onEdit?: () => void }) {
  const network = networkById(card.networkId);
  return (
    <>
      <DescriptionList isCompact>
        <DescriptionListGroup>
          <DescriptionListTerm>Role</DescriptionListTerm>
          <DescriptionListDescription>{card.role}</DescriptionListDescription>
        </DescriptionListGroup>
        <DescriptionListGroup>
          <DescriptionListTerm>Network</DescriptionListTerm>
          <DescriptionListDescription>
            {network?.label}
            {network?.namespace ? ` (${network.namespace})` : ""}
            {network ? ` · ${network.topology}` : ""}
          </DescriptionListDescription>
        </DescriptionListGroup>
        {card.portCount !== undefined ? (
          <DescriptionListGroup>
            <DescriptionListTerm>Ports in snapshot</DescriptionListTerm>
            <DescriptionListDescription>{card.portCount}</DescriptionListDescription>
          </DescriptionListGroup>
        ) : null}
        {card.natCount !== undefined ? (
          <DescriptionListGroup>
            <DescriptionListTerm>NAT rules in snapshot</DescriptionListTerm>
            <DescriptionListDescription>{card.natCount}</DescriptionListDescription>
          </DescriptionListGroup>
        ) : null}
        <DescriptionListGroup>
          <DescriptionListTerm>Detail</DescriptionListTerm>
          <DescriptionListDescription>{card.detail}</DescriptionListDescription>
        </DescriptionListGroup>
      </DescriptionList>
      <Alert isInline variant="info" title="No error trace in this snapshot" className="pf-v6-u-mt-md">
        The cnv-1 capture is healthy and has no findings. Selecting an object shows the northbound row. It does not
        explain a failure. That needs a backend the console does not have yet.
      </Alert>
      {onEdit ? (
        <Button variant="secondary" className="pf-v6-u-mt-md" onClick={onEdit}>
          Edit network
        </Button>
      ) : null}
    </>
  );
}
