import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import { useNavigate } from "react-router";
import {
  Alert,
  AlertActionLink,
  Button,
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  Drawer,
  DrawerActions,
  DrawerCloseButton,
  DrawerContent,
  DrawerContentBody,
  DrawerHead,
  DrawerPanelBody,
  DrawerPanelContent,
  Label,
  MenuToggle,
  SearchInput,
  Select,
  SelectList,
  SelectOption,
  Switch,
  Tab,
  Tabs,
  TabTitleText,
  Title,
  Tooltip,
  Toolbar,
  ToolbarContent,
  ToolbarItem,
  TreeView,
  type TreeViewDataItem,
} from "@patternfly/react-core";
import ClusterIcon from "@patternfly/react-icons/dist/esm/icons/cluster-icon";
import ExternalLinkAltIcon from "@patternfly/react-icons/dist/esm/icons/external-link-alt-icon";
import ExclamationCircleIcon from "@patternfly/react-icons/dist/esm/icons/exclamation-circle-icon";
import ExclamationTriangleIcon from "@patternfly/react-icons/dist/esm/icons/exclamation-triangle-icon";
import NetworkIcon from "@patternfly/react-icons/dist/esm/icons/network-icon";
import PencilAltIcon from "@patternfly/react-icons/dist/esm/icons/pencil-alt-icon";
import ServerIcon from "@patternfly/react-icons/dist/esm/icons/server-icon";
import NmStateCapabilityInlineAlert from "../NmStateCapabilityInlineAlert";
import { useNmStateDependencyBlocked } from "../useNmStateDependencyBlocked";
import {
  readStoredDrawerWidth,
  storeDrawerWidth,
  TOPO_EXPLORER_DRAWER_WIDTH_KEY,
} from "./topologyDrawerResize";
import { Tbody, Td, Th, Thead, Tr } from "@patternfly/react-table";
import { OcsPrototypeListTable } from "../../../components/dataView/OcsPrototypeListTable";
import {
  CNV1_NETWORKS,
  CNV1_NODES,
  CNV1_SCALE_NODE_COUNT,
  CNV1_TIERS,
  PHYSICAL_LANES,
  cardForNode,
  cardsForNetwork,
  networkById,
  physicalItemsForNode,
  type Cnv1Card,
  type Cnv1Network,
  type Cnv1PhysicalItem,
  type Cnv1TierId,
} from "./cnv1Model";
import "./topologyExplorer.css";
import type { TopologyEditorSession } from "../topologyEditor";
import type { UdnRecord } from "../networkingMockData";
import { udnDetailPath } from "../networkingMockData";
import {
  isSessionNetworkId,
  sessionNetworkId,
  udnRecordToExplorerNetwork,
} from "./topologySessionOverlay";
import {
  buildSessionNetworkAssets,
  mergeCardsResolver,
  type CardsForNetwork,
} from "./topologyDynamicNetwork";
import {
  conditionStatusLabelColor,
  networkColumnModifierClass,
  networkKindLabelColor,
} from "./networkKindVisual";
import { logicalObjectConfigRows, physicalConfigRows } from "./topologyObjectConfig";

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
  | { type: "node"; nodeName: string };

type ExplorerDrawer =
  | { type: "card"; card: Cnv1Card }
  | { type: "physical"; item: Cnv1PhysicalItem }
  | { type: "condition"; condition: DemoCondition };

type ObjectFilter = "all" | "switch" | "router";

const FILTER_LABELS: Record<ObjectFilter, string> = {
  all: "All objects",
  switch: "Switches",
  router: "Routers",
};

function findTreeItems(items: TreeViewDataItem[], ids: string[]): TreeViewDataItem[] {
  const found: TreeViewDataItem[] = [];
  items.forEach((item) => {
    if (item.id && ids.includes(String(item.id))) found.push(item);
    if (item.children) found.push(...findTreeItems(item.children, ids));
  });
  return found;
}

/** Pods and VMs already named elsewhere in the prototype, on the default network. */
const NAMED_ATTACHMENTS: {
  name: string;
  kind: "Pod" | "VirtualMachine";
  namespace: string;
  ip: string;
  node: string;
  status?: "Failed" | "Running";
}[] = [
  { name: "frontend-7f8b9c", kind: "Pod", namespace: "prod-frontend", ip: "10.128.2.14", node: "cnv-1" },
  { name: "dns-default-8xk2", kind: "Pod", namespace: "openshift-dns", ip: "10.128.0.4", node: "cnv-1" },
  { name: "node-exporter-xk2", kind: "Pod", namespace: "openshift-monitoring", ip: "10.129.0.8", node: "cnv-2" },
  { name: "nettest-drop-01", kind: "Pod", namespace: "packet-drop-test", ip: "10.131.0.22", node: "cnv-3", status: "Failed" },
  { name: "payments-api-6c8d9f7b5-hx4m2", kind: "Pod", namespace: "demo-workloads", ip: "10.128.2.31", node: "cnv-4" },
  { name: "frontend-app-7d5f6b8c4-m2k9p", kind: "Pod", namespace: "demo-workloads", ip: "10.128.2.40", node: "worker-1" },
  { name: "mysql-5f4c4f898d-2fmrq", kind: "Pod", namespace: "demo-workloads", ip: "10.128.2.18", node: "ctrl-1" },
  { name: "web-vm-01", kind: "VirtualMachine", namespace: "tenant-a", ip: "192.168.100.21", node: "cnv-1" },
];

const NAMED_POLICIES: { name: string; namespace: string; selector: string }[] = [
  { name: "allow-frontend-to-api", namespace: "prod-frontend", selector: "app=api" },
  { name: "default-deny-ingress", namespace: "staging", selector: "all pods" },
];

type DemoCondition = {
  id: string;
  severity: "danger" | "warning";
  statusLabel: string;
  title: string;
  object: string;
  where: string;
  detail: string;
  remedy: string;
  docHref: string;
  nodeName?: string;
  networkId?: string;
  cardRole?: string;
};

const DEMO_CONDITIONS: DemoCondition[] = [
  {
    id: "packet-drop",
    severity: "danger",
    statusLabel: "Failed",
    title: "Pod failed to attach",
    object: "nettest-drop-01",
    where: "cnv-3 · Cluster default",
    detail: "Failed: nettest-drop-01 could not attach to the default pod network.",
    remedy:
      "Check events for nettest-drop-01 in packet-drop-test. Then check the ovnkube-node pod on cnv-3, including its readiness probes. That is where a refused port is recorded.",
    docHref:
      "https://docs.redhat.com/en/documentation/openshift_container_platform/4.22/html/ovn-kubernetes_network_plugin/ovn-kubernetes-troubleshooting-sources",
    nodeName: "cnv-3",
    networkId: "default",
    cardRole: "Node switch",
  },
  {
    id: "mtu-mismatch",
    severity: "warning",
    statusLabel: "Degraded",
    title: "MTU mismatch on migrated web segment",
    object: "migrated-nsx-web",
    where: "NAD localnet-rzpi1d · tenant-a",
    detail: "localnet-rzpi1d expects MTU 1500. The interface is MTU 9000. Traffic can drop where they disagree.",
    remedy:
      "This is a localnet network, so the NetworkAttachmentDefinition MTU has to match the secondary interface. Set localnet-rzpi1d to 9000, or set the interface to 1500. migrated-nsx-web reported the mismatch. It does not set the MTU.",
    docHref:
      "https://docs.redhat.com/en/documentation/openshift_container_platform/4.22/html/multiple_networks/secondary-networks",
  },
];

function conditionsForNode(nodeName: string) {
  return DEMO_CONDITIONS.filter((condition) => condition.nodeName === nodeName);
}

function conditionsForNetwork(networkId: string) {
  return DEMO_CONDITIONS.filter((condition) => condition.networkId === networkId);
}

function cardForCondition(condition: DemoCondition): Cnv1Card | null {
  if (!condition.networkId || !condition.cardRole || !condition.nodeName) return null;
  const template = cardsForNetwork(condition.networkId).find(
    (card) => card.perNode && card.role === condition.cardRole
  );
  return template ? cardForNode(template, condition.nodeName) : null;
}

function editSessionForCondition(condition: DemoCondition): TopologyEditorSession | null {
  if (condition.id !== "mtu-mismatch") return null;
  return {
    kind: "multi-network-policy",
    mode: "edit",
    initialName: "migrated-nsx-web",
    initialNamespace: "tenant-a",
  };
}

type ConditionActionApi = {
  viewPorts: (condition: DemoCondition) => void;
  review: ((condition: DemoCondition) => void) | null;
};

const ConditionActionsContext = createContext<ConditionActionApi>({
  viewPorts: () => undefined,
  review: null,
});

function ConditionActionButtons({
  condition,
  variant,
}: {
  condition: DemoCondition;
  variant: "alert" | "tip";
}) {
  const { viewPorts, review } = useContext(ConditionActionsContext);
  const ports = cardForCondition(condition);
  const session = editSessionForCondition(condition);
  const learnMore = (
    <span className="ocs-topo-explorer__doc-link-label">
      Learn more
      <ExternalLinkAltIcon />
    </span>
  );
  const learnMoreA11y = <span className="pf-v6-u-screen-reader"> (opens in a new tab)</span>;
  if (variant === "alert") {
    return (
      <>
        {ports && ports.portCount !== undefined ? (
          <AlertActionLink onClick={() => viewPorts(condition)}>View ports</AlertActionLink>
        ) : null}
        {session && review ? (
          <AlertActionLink onClick={() => review(condition)}>Review {condition.object}</AlertActionLink>
        ) : null}
        <AlertActionLink
          className="ocs-topo-explorer__doc-link"
          component="a"
          href={condition.docHref}
          target="_blank"
          rel="noopener noreferrer"
        >
          {learnMore}
          {learnMoreA11y}
        </AlertActionLink>
      </>
    );
  }
  return (
    <div className="ocs-topo-explorer__tip-actions" onMouseDown={(event) => event.preventDefault()}>
      {ports && ports.portCount !== undefined ? (
        <Button variant="link" isInline className="ocs-topo-explorer__tip-action" onClick={() => viewPorts(condition)}>
          View ports
        </Button>
      ) : null}
      {session && review ? (
        <Button variant="link" isInline className="ocs-topo-explorer__tip-action" onClick={() => review(condition)}>
          Review {condition.object}
        </Button>
      ) : null}
      <Button
        variant="link"
        isInline
        component="a"
        href={condition.docHref}
        target="_blank"
        rel="noopener noreferrer"
        className="ocs-topo-explorer__doc-link ocs-topo-explorer__tip-action"
      >
        {learnMore}
        {learnMoreA11y}
      </Button>
    </div>
  );
}

function ConditionTip({ condition, children }: { condition: DemoCondition; children: ReactElement }) {
  return (
    <Tooltip
      isContentLeftAligned
      maxWidth="22rem"
      exitDelay={400}
      content={
        <div className="ocs-topo-explorer__tip">
          <p className="ocs-topo-explorer__tip-title">{condition.title}</p>
          <p>{condition.detail}</p>
          <p>{condition.remedy}</p>
          <ConditionActionButtons condition={condition} variant="tip" />
        </div>
      }
    >
      {children}
    </Tooltip>
  );
}

function conditionsForCard(card: Cnv1Card) {
  return DEMO_CONDITIONS.filter(
    (condition) =>
      condition.cardRole === card.role &&
      condition.networkId === card.networkId &&
      (!condition.nodeName || card.nodeName === condition.nodeName)
  );
}

function conditionForPhysical(item: Cnv1PhysicalItem) {
  if (!item.networkId) return undefined;
  return primaryCondition(
    DEMO_CONDITIONS.filter(
      (condition) =>
        condition.networkId === item.networkId &&
        (!condition.nodeName || condition.nodeName === item.nodeName)
    )
  );
}

function conditionForChip(networkId: string, role: string, nodeName: string | null) {
  return primaryCondition(
    DEMO_CONDITIONS.filter(
      (condition) =>
        condition.cardRole === role &&
        condition.networkId === networkId &&
        (!nodeName || condition.nodeName === nodeName)
    )
  );
}

function primaryCondition(conditions: DemoCondition[]) {
  return conditions.find((condition) => condition.severity === "danger") ?? conditions[0];
}

function ConditionAlert({ condition }: { condition: DemoCondition }) {
  return (
    <Alert
      isInline
      variant={condition.severity === "danger" ? "danger" : "warning"}
      title={condition.title}
      className="pf-v6-u-mb-md"
      actionLinks={<ConditionActionButtons condition={condition} variant="alert" />}
    >
      <p>{condition.detail}</p>
      <p className="pf-v6-u-mt-sm">{condition.remedy}</p>
    </Alert>
  );
}

function StatusGlyph({ severity, label }: { severity: "danger" | "warning"; label: string }) {
  const Icon = severity === "danger" ? ExclamationCircleIcon : ExclamationTriangleIcon;
  return (
    <span className={`ocs-topo-explorer__status ocs-topo-explorer__status--${severity}`}>
      <Icon aria-hidden />
      <span>{label}</span>
    </span>
  );
}

function treeStatusLabel(label: string, condition?: DemoCondition) {
  if (!condition) return label;
  return (
    <ConditionTip condition={condition}>
      <span className="ocs-topo-explorer__tree-label">
        {label}
        <Label isCompact color={conditionStatusLabelColor(condition.severity)}>
          {condition.statusLabel}
        </Label>
      </span>
    </ConditionTip>
  );
}

function insightsTitle(conditions: DemoCondition[]) {
  const primary = primaryCondition(conditions);
  return (
    <TabTitleText>
      <span className="ocs-topo-explorer__tree-label">
        Insights
        {primary ? <StatusGlyph severity={primary.severity} label={String(conditions.length)} /> : null}
      </span>
    </TabTitleText>
  );
}

function EditPencil({ label, onEdit }: { label: string; onEdit: () => void }) {
  return <Button variant="plain" aria-label={label} icon={<PencilAltIcon />} onClick={onEdit} />;
}

function attachmentsForCard(card: Cnv1Card) {
  if (card.role !== "Node switch" || card.networkId !== "default") return [];
  return NAMED_ATTACHMENTS.filter((row) => !card.nodeName || row.node === card.nodeName);
}

function aggregateKey(networkId: string, tier: Cnv1TierId) {
  return `${networkId}:${tier}`;
}

function cardHaystack(card: Cnv1Card): string {
  const network = networkById(card.networkId);
  return [card.label, card.role, card.detail, card.nodeName, network?.label, ...(card.addresses ?? [])]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

function cardMatches(card: Cnv1Card, query: string, objectFilter: ObjectFilter): boolean {
  if (objectFilter === "switch" && !card.role.toLowerCase().includes("switch")) return false;
  if (objectFilter === "router" && !card.role.toLowerCase().includes("router")) return false;
  if (!query) return true;
  return cardHaystack(card).includes(query.toLowerCase());
}

export default function TopologyExplorer({
  guard,
  onEditNetwork,
  sessionOverlayNetworks = [],
}: {
  /** Run an action now, or after the open editor is closed. */
  guard?: (action: () => void) => void;
  onEditNetwork?: (session: TopologyEditorSession) => void;
  /** UDN/CUDN created this session; ladder column uses illustrative OVN cards from topologyDynamicNetwork. */
  sessionOverlayNetworks?: UdnRecord[];
}) {
  const navigate = useNavigate();
  const run = (action: () => void) => {
    if (guard) guard(action);
    else action();
  };
  const nmstateBlocked = useNmStateDependencyBlocked();
  const [selection, setSelection] = useState<ExplorerSelection>({ type: "cluster" });
  const [collapseRepeats, setCollapseRepeats] = useState(true);
  const [expandedAggregates, setExpandedAggregates] = useState<Set<string>>(() => new Set());
  const [nodeTab, setNodeTab] = useState("physical");
  const [drawer, setDrawer] = useState<ExplorerDrawer | null>(null);
  const [drawerTab, setDrawerTab] = useState("overview");
  const [detailPanelSize, setDetailPanelSize] = useState(() =>
    readStoredDrawerWidth(TOPO_EXPLORER_DRAWER_WIDTH_KEY, "420px"),
  );
  const [query, setQuery] = useState("");
  const [objectFilter, setObjectFilter] = useState<ObjectFilter>("all");
  const [filterOpen, setFilterOpen] = useState(false);
  const [networkFilter, setNetworkFilter] = useState("all");
  const [nodeFilter, setNodeFilter] = useState("all");
  const [networkFilterOpen, setNetworkFilterOpen] = useState(false);
  const [nodeFilterOpen, setNodeFilterOpen] = useState(false);
  const [scopeTab, setScopeTab] = useState("logical");

  useEffect(() => {
    if (!drawer || drawer.type === "condition") return;
    const id = drawer.type === "card" ? drawer.card.id : drawer.item.id;
    const node = document.querySelector(`[data-topo-id="${CSS.escape(id)}"]`);
    node?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [drawer]);

  const selectionType = selection.type;
  useEffect(() => {
    setScopeTab(selectionType === "node" ? "physical" : "logical");
  }, [selectionType]);

  const showNode = selection.type === "node" && !nmstateBlocked;
  const nodeBlocked = selection.type === "node" && nmstateBlocked;
  const selectedNodeName = selection.type === "node" ? selection.nodeName : null;
  const activeNetworkId = selection.type === "network" ? selection.networkId : null;
  const searching = query.trim().length > 0 || objectFilter !== "all";
  const collapseActive = collapseRepeats && !showNode && !searching;

  const sessionNetworkRows = useMemo(
    () => sessionOverlayNetworks.map(udnRecordToExplorerNetwork),
    [sessionOverlayNetworks]
  );
  const catalogNetworks = useMemo(() => [...CNV1_NETWORKS, ...sessionNetworkRows], [sessionNetworkRows]);
  const sessionOverlayIds = useMemo(
    () => new Set(sessionOverlayNetworks.map(sessionNetworkId)),
    [sessionOverlayNetworks]
  );
  const sessionRecordByNetworkId = useMemo(() => {
    const map = new Map<string, UdnRecord>();
    sessionOverlayNetworks.forEach((record) => map.set(sessionNetworkId(record), record));
    return map;
  }, [sessionOverlayNetworks]);

  const sessionNetworkAssets = useMemo(
    () => buildSessionNetworkAssets(sessionOverlayNetworks),
    [sessionOverlayNetworks]
  );
  const resolveCards = useMemo(
    () => mergeCardsResolver(sessionNetworkAssets.cardsByNetworkId),
    [sessionNetworkAssets.cardsByNetworkId]
  );

  const resolveNetwork = useCallback(
    (id: string): Cnv1Network | undefined => {
      if (isSessionNetworkId(id)) {
        const record = sessionRecordByNetworkId.get(id);
        return record ? udnRecordToExplorerNetwork(record) : undefined;
      }
      return networkById(id);
    },
    [sessionRecordByNetworkId]
  );

  const treeData = useMemo((): TreeViewDataItem[] => {
    const networkChildren: TreeViewDataItem[] = catalogNetworks.map((network) => ({
      id: `network:${network.id}`,
      name: treeStatusLabel(network.label, primaryCondition(conditionsForNetwork(network.id))),
      icon: <NetworkIcon />,
    }));
    const nodeChildren: TreeViewDataItem[] = CNV1_NODES.map((node) => ({
      id: `node:${node.name}`,
      name: treeStatusLabel(node.name, primaryCondition(conditionsForNode(node.name))),
      icon: <ServerIcon />,
    }));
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
  }, [catalogNetworks]);

  const activeIds = useMemo(() => {
    if (selection.type === "cluster") return ["cluster"];
    if (selection.type === "network") return [`network:${selection.networkId}`];
    return [`node:${selection.nodeName}`];
  }, [selection]);

  const activeItems = useMemo(() => findTreeItems(treeData, activeIds), [treeData, activeIds]);

  /** Ladder shows every network column unless the toolbar network filter scopes it. Tree network selection does not hide other columns. */
  const ladderNetworks = catalogNetworks.filter((network) => {
    if (networkFilter !== "all" && network.id !== networkFilter) return false;
    return true;
  });

  const sessionOverlayCountRef = useRef(sessionOverlayNetworks.length);
  useEffect(() => {
    if (sessionOverlayNetworks.length <= sessionOverlayCountRef.current) {
      sessionOverlayCountRef.current = sessionOverlayNetworks.length;
      return;
    }
    sessionOverlayCountRef.current = sessionOverlayNetworks.length;
    const latest = sessionOverlayNetworks[sessionOverlayNetworks.length - 1];
    const networkId = sessionNetworkId(latest);
    setSelection({ type: "network", networkId });
    setNetworkFilter("all");
    setScopeTab("logical");
    requestAnimationFrame(() => {
      document
        .querySelector(`[data-network-column="${networkId}"]`)
        ?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
    });
  }, [sessionOverlayNetworks]);
  const scopedNodeName = showNode ? selectedNodeName : nodeFilter !== "all" ? nodeFilter : null;

  const onTreeSelect = (_event: MouseEvent, item: TreeViewDataItem) => {
    const id = String(item.id ?? "");
    const apply = (next: ExplorerSelection, tab?: string) => {
      run(() => {
        setSelection(next);
        setDrawer(null);
        if (tab) setNodeTab(tab);
      });
    };
    if (id === "cluster") {
      apply({ type: "cluster" });
      return;
    }
    if (id.startsWith("network:")) {
      const networkId = id.slice("network:".length);
      if (isSessionNetworkId(networkId)) {
        const record = sessionRecordByNetworkId.get(networkId);
        if (record) navigate(udnDetailPath(record));
        return;
      }
      apply({ type: "network", networkId });
      return;
    }
    if (id.startsWith("node:")) {
      apply({ type: "node", nodeName: id.slice("node:".length) }, "physical");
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

  const openCard = (card: Cnv1Card) => {
    run(() => {
      if (card.perNode) {
        setExpandedAggregates((current) => {
          const next = new Set(current);
          next.add(aggregateKey(card.networkId, card.tier));
          return next;
        });
      }
      setDrawer({ type: "card", card });
      setDrawerTab("overview");
    });
  };

  const openPhysical = (item: Cnv1PhysicalItem) => {
    run(() => {
      setDrawer({ type: "physical", item });
      setDrawerTab("overview");
    });
  };

  const openCondition = (condition: DemoCondition) => {
    run(() => {
      if (revealConditionCard(condition, "overview")) return;
      setSelection({ type: "cluster" });
      setScopeTab("logical");
      setDrawer({ type: "condition", condition });
      setDrawerTab("overview");
    });
  };

  const viewConditionPorts = (condition: DemoCondition) => {
    run(() => {
      revealConditionCard(condition, "ports");
    });
  };

  const revealConditionCard = (condition: DemoCondition, tab: "overview" | "ports") => {
    const card = cardForCondition(condition);
    if (!card || !condition.networkId) return false;
    const networkId = condition.networkId;
    setExpandedAggregates((current) => {
      const next = new Set(current);
      next.add(aggregateKey(networkId, card.tier));
      return next;
    });
    const onMatchingNode = selection.type === "node" && selection.nodeName === condition.nodeName;
    const onMatchingNetwork = selection.type === "network" && selection.networkId === networkId;
    const onCluster =
      selection.type === "cluster" && (networkFilter === "all" || networkFilter === networkId);
    if (onMatchingNode) {
      setNodeTab("logical");
    } else if (!onMatchingNetwork && !onCluster) {
      setSelection({ type: "network", networkId });
      setNetworkFilter("all");
      setScopeTab("logical");
    }
    setDrawer({ type: "card", card });
    setDrawerTab(tab);
    return true;
  };

  const reviewCondition = (condition: DemoCondition) => {
    const session = editSessionForCondition(condition);
    if (!session || !onEditNetwork) return;
    setDrawer(null);
    run(() => onEditNetwork(session));
  };

  const heading =
    selection.type === "node"
      ? `Node ${selection.nodeName}`
      : selection.type === "network"
        ? (resolveNetwork(selection.networkId)?.label ?? "Network")
        : "Cluster logical topology";

  const columns = (
    <NetworkColumns
      networks={ladderNetworks}
      focusedNetworkId={activeNetworkId}
      nodeName={scopedNodeName}
      collapseActive={collapseActive}
      expandedAggregates={expandedAggregates}
      onToggleAggregate={toggleAggregate}
      onOpenCard={openCard}
      onEditNetwork={onEditNetwork ? (session) => run(() => onEditNetwork(session)) : undefined}
      query={query.trim()}
      objectFilter={objectFilter}
      selectedCardId={drawer?.type === "card" ? drawer.card.id : null}
      resolveCards={resolveCards}
    />
  );

  return (
    <ConditionActionsContext.Provider
      value={{
        viewPorts: viewConditionPorts,
        review: onEditNetwork ? reviewCondition : null,
      }}
    >
    <div className="ocs-topo-explorer">
      <aside className="ocs-topo-explorer__tree" aria-label="Cluster, networks, and nodes">
        <TreeView hasGuides hasSelectableNodes data={treeData} activeItems={activeItems} onSelect={onTreeSelect} />
      </aside>
      <div className="ocs-topo-explorer__main">
        <div className="ocs-topo-explorer__toolbar">
          <h2 className="ocs-topo-explorer__heading">{heading}</h2>
          <Toolbar>
            <ToolbarContent>
              <ToolbarItem>
                <SearchInput
                  placeholder="Find by name, IP, or node"
                  value={query}
                  onChange={(_event, value) => setQuery(value)}
                  onClear={() => setQuery("")}
                  aria-label="Find a network object"
                />
              </ToolbarItem>
              <ToolbarItem>
                <Select
                  isOpen={filterOpen}
                  selected={objectFilter}
                  onSelect={(_event, value) => {
                    if (value === "all" || value === "switch" || value === "router") setObjectFilter(value);
                    setFilterOpen(false);
                  }}
                  onOpenChange={setFilterOpen}
                  toggle={(toggleRef) => (
                    <MenuToggle
                      ref={toggleRef}
                      onClick={() => setFilterOpen((open) => !open)}
                      isExpanded={filterOpen}
                    >
                      {FILTER_LABELS[objectFilter]}
                    </MenuToggle>
                  )}
                >
                  <SelectList>
                    {(Object.keys(FILTER_LABELS) as ObjectFilter[]).map((id) => (
                      <SelectOption key={id} value={id}>
                        {FILTER_LABELS[id]}
                      </SelectOption>
                    ))}
                  </SelectList>
                </Select>
              </ToolbarItem>
              <ToolbarItem>
                <Select
                  isOpen={networkFilterOpen}
                  selected={networkFilter}
                  onSelect={(_event, value) => {
                    if (typeof value === "string") setNetworkFilter(value);
                    setNetworkFilterOpen(false);
                  }}
                  onOpenChange={setNetworkFilterOpen}
                  toggle={(toggleRef) => (
                    <MenuToggle
                      ref={toggleRef}
                      onClick={() => setNetworkFilterOpen((open) => !open)}
                      isExpanded={networkFilterOpen}
                    >
                      {networkFilter === "all"
                        ? "All networks"
                        : (resolveNetwork(networkFilter)?.label ?? "Network")}
                    </MenuToggle>
                  )}
                >
                  <SelectList>
                    <SelectOption value="all">All networks</SelectOption>
                    {catalogNetworks.map((network) => (
                      <SelectOption key={network.id} value={network.id}>
                        {network.label}
                      </SelectOption>
                    ))}
                  </SelectList>
                </Select>
              </ToolbarItem>
              <ToolbarItem>
                <Select
                  isOpen={nodeFilterOpen}
                  selected={nodeFilter}
                  onSelect={(_event, value) => {
                    if (typeof value === "string") setNodeFilter(value);
                    setNodeFilterOpen(false);
                  }}
                  onOpenChange={setNodeFilterOpen}
                  toggle={(toggleRef) => (
                    <MenuToggle
                      ref={toggleRef}
                      onClick={() => setNodeFilterOpen((open) => !open)}
                      isExpanded={nodeFilterOpen}
                    >
                      {nodeFilter === "all" ? "All nodes" : nodeFilter}
                    </MenuToggle>
                  )}
                >
                  <SelectList>
                    <SelectOption value="all">All nodes</SelectOption>
                    {CNV1_NODES.map((node) => (
                      <SelectOption key={node.name} value={node.name}>
                        {node.name}
                      </SelectOption>
                    ))}
                  </SelectList>
                </Select>
              </ToolbarItem>
              {selection.type === "node" ? null : (
                <ToolbarItem align={{ default: "alignEnd" }}>
                  <Switch
                    id="cnv1-collapse-repeats"
                    label="Collapse repeated node objects"
                    isChecked={collapseRepeats}
                    onChange={(_event, checked) => setCollapseRepeats(checked)}
                  />
                </ToolbarItem>
              )}
            </ToolbarContent>
          </Toolbar>
        </div>
        <div className="ocs-topo-explorer__stage">
          <Drawer isExpanded={drawer !== null} isInline position="end">
            <DrawerContent
              panelContent={
                drawer ? (
                  <DrawerPanelContent
                    isResizable
                    id="ocs-topo-explorer-detail-panel"
                    className="ocs-topo-explorer__detail-drawer"
                    defaultSize={detailPanelSize}
                    minSize="280px"
                    maxSize="75%"
                    onResize={(_event, width) => {
                      const px = `${Math.round(width)}px`;
                      setDetailPanelSize(px);
                      storeDrawerWidth(TOPO_EXPLORER_DRAWER_WIDTH_KEY, width);
                    }}
                  >
                    <DetailDrawer
                      drawer={drawer}
                      tab={drawerTab}
                      onTabChange={setDrawerTab}
                      onClose={() => setDrawer(null)}
                      onOpenCard={openCard}
                      onOpenPhysical={openPhysical}
                      resolveCards={resolveCards}
                      resolveNetwork={resolveNetwork}
                      sessionRecordByNetworkId={sessionRecordByNetworkId}
                      onEditNetwork={
                        onEditNetwork
                          ? (session) => {
                              setDrawer(null);
                              run(() => onEditNetwork(session));
                            }
                          : undefined
                      }
                    />
                  </DrawerPanelContent>
                ) : undefined
              }
            >
              <DrawerContentBody>
                {nodeBlocked ? (
                  <div className="ocs-topo-explorer__node-body">
                    <NmStateCapabilityInlineAlert actionLabel="open the node view" />
                  </div>
                ) : showNode && selectedNodeName ? (
                  <NodeView
                    nodeName={selectedNodeName}
                    nodeTab={nodeTab}
                    onTabChange={setNodeTab}
                    onOpenPhysical={openPhysical}
                    onOpenCondition={openCondition}
                    selectedPhysicalId={drawer?.type === "physical" ? drawer.item.id : null}
                    query={query.trim()}
                    logical={columns}
                    sessionPhysicalNetworks={sessionNetworkAssets.networks}
                  />
                ) : (
                  <Tabs
                    activeKey={scopeTab}
                    onSelect={(_event, key) => {
                      const next = String(key);
                      setScopeTab(next);
                      if (next !== "logical") setDrawer(null);
                    }}
                    aria-label="Topology views"
                  >
                    <Tab eventKey="logical" title={<TabTitleText>Logical topology</TabTitleText>}>
                      {columns}
                    </Tab>
                    {selection.type === "cluster" ? (
                      <Tab eventKey="networks" title={<TabTitleText>Networks</TabTitleText>}>
                        <NetworkCatalog
                          networks={catalogNetworks}
                          sessionOverlayIds={sessionOverlayIds}
                          query={query.trim()}
                          onEditNetwork={onEditNetwork ? (session) => run(() => onEditNetwork(session)) : undefined}
                          onOpen={(networkId) =>
                            run(() => {
                              if (isSessionNetworkId(networkId)) {
                                const record = sessionRecordByNetworkId.get(networkId);
                                if (record) navigate(udnDetailPath(record));
                                return;
                              }
                              setSelection({ type: "network", networkId });
                              setDrawer(null);
                            })
                          }
                        />
                      </Tab>
                    ) : null}
                    {selection.type === "cluster" ? (
                      <Tab eventKey="insights" title={<TabTitleText>Insights</TabTitleText>}>
                        <InsightsTable conditions={DEMO_CONDITIONS} onOpen={openCondition} />
                      </Tab>
                    ) : null}
                    {selection.type === "network" && activeNetworkId ? (
                      <Tab eventKey="details" title={<TabTitleText>Details</TabTitleText>}>
                        <NetworkDetails
                          networkId={activeNetworkId}
                          sessionRecord={sessionRecordByNetworkId.get(activeNetworkId)}
                          resolveNetwork={resolveNetwork}
                          resolveCards={resolveCards}
                          onEditNetwork={
                            onEditNetwork ? (session) => run(() => onEditNetwork(session)) : undefined
                          }
                          onOpenList={(record) => navigate(udnDetailPath(record))}
                        />
                      </Tab>
                    ) : null}
                    {selection.type === "network" && activeNetworkId ? (
                      <Tab eventKey="placement" title={<TabTitleText>Placement</TabTitleText>}>
                        <PlacementTable networkId={activeNetworkId} resolveNetwork={resolveNetwork} />
                      </Tab>
                    ) : null}
                  </Tabs>
                )}
              </DrawerContentBody>
            </DrawerContent>
          </Drawer>
        </div>
      </div>
    </div>
    </ConditionActionsContext.Provider>
  );
}

function NodeView({
  nodeName,
  nodeTab,
  onTabChange,
  onOpenPhysical,
  onOpenCondition,
  selectedPhysicalId,
  query,
  logical,
  sessionPhysicalNetworks = [],
}: {
  nodeName: string;
  nodeTab: string;
  onTabChange: (tab: string) => void;
  onOpenPhysical: (item: Cnv1PhysicalItem) => void;
  onOpenCondition: (condition: DemoCondition) => void;
  selectedPhysicalId: string | null;
  query: string;
  logical: ReactNode;
  sessionPhysicalNetworks?: Cnv1Network[];
}) {
  const nodeConditions = conditionsForNode(nodeName);
  const needle = query.toLowerCase();
  const items = physicalItemsForNode(nodeName, sessionPhysicalNetworks).filter((item) => {
    if (!needle) return true;
    return `${item.label} ${item.detail} ${item.configuredBy} ${item.nodeName}`.toLowerCase().includes(needle);
  });
  return (
    <div className="ocs-topo-explorer__node">
      <Tabs activeKey={nodeTab} onSelect={(_event, key) => onTabChange(String(key))} aria-label="Node views">
        <Tab eventKey="physical" title={<TabTitleText>Physical topology</TabTitleText>}>
          <div className="ocs-topo-explorer__lanes" aria-label={`Physical topology for ${nodeName}`}>
            {items.length === 0 ? <p className="ocs-topo-explorer__empty">No objects match.</p> : null}
            {PHYSICAL_LANES.map((lane) => {
              const laneItems = items.filter((item) => item.lane === lane.id);
              return (
              <section key={lane.id} className="ocs-topo-explorer__lane">
                <h3 className="ocs-topo-explorer__lane-title">{lane.label}</h3>
                {laneItems.length === 0 ? (
                  <p className="ocs-topo-explorer__lane-empty">Not in the cnv-1 snapshot.</p>
                ) : null}
                {laneItems.map((item) => (
                    <PhysicalCard
                      key={item.id}
                      item={item}
                      selected={selectedPhysicalId === item.id}
                      onOpen={onOpenPhysical}
                    />
                  ))}
              </section>
              );
            })}
          </div>
        </Tab>
        <Tab eventKey="logical" title={<TabTitleText>Logical topology</TabTitleText>}>
          {logical}
        </Tab>
        <Tab eventKey="routes" title={<TabTitleText>Routes</TabTitleText>}>
          <SnapshotNote
            title="Routes are not in this snapshot"
            body="Kernel routes come from NodeNetworkState. The cnv-1 file is an OVN northbound capture, so this tab has no route table yet."
          />
        </Tab>
        <Tab eventKey="insights" title={insightsTitle(nodeConditions)}>
          <InsightsTable conditions={nodeConditions} onOpen={onOpenCondition} />
        </Tab>
      </Tabs>
    </div>
  );
}

function NetworkColumns({
  networks,
  focusedNetworkId,
  nodeName,
  collapseActive,
  expandedAggregates,
  onToggleAggregate,
  onOpenCard,
  onEditNetwork,
  query,
  objectFilter,
  selectedCardId,
  resolveCards,
}: {
  networks: Cnv1Network[];
  focusedNetworkId: string | null;
  nodeName: string | null;
  collapseActive: boolean;
  expandedAggregates: Set<string>;
  onToggleAggregate: (key: string) => void;
  onOpenCard: (card: Cnv1Card) => void;
  onEditNetwork?: (session: TopologyEditorSession) => void;
  query: string;
  objectFilter: ObjectFilter;
  selectedCardId: string | null;
  resolveCards: CardsForNetwork;
}) {
  const anyVisible = networks.some((network) =>
    columnHasMatch(network.id, nodeName, collapseActive, expandedAggregates, query, objectFilter, resolveCards)
  );
  if (!anyVisible) {
    return <p className="ocs-topo-explorer__empty">No objects match.</p>;
  }
  return (
    <div className="ocs-topo-explorer__columns" aria-label="Logical topology">
      {networks.map((network) => (
        <NetworkColumn
          key={network.id}
          network={network}
          focused={focusedNetworkId === network.id}
          nodeName={nodeName}
          collapseActive={collapseActive}
          expandedAggregates={expandedAggregates}
          onToggleAggregate={onToggleAggregate}
          onOpenCard={onOpenCard}
          onEditNetwork={onEditNetwork}
          query={query}
          objectFilter={objectFilter}
          selectedCardId={selectedCardId}
          resolveCards={resolveCards}
        />
      ))}
    </div>
  );
}

function columnHasMatch(
  networkId: string,
  nodeName: string | null,
  collapseActive: boolean,
  expandedAggregates: Set<string>,
  query: string,
  objectFilter: ObjectFilter,
  resolveCards: CardsForNetwork
): boolean {
  return CNV1_TIERS.some((tier) =>
    cardsInCell(networkId, tier.id, nodeName, collapseActive, expandedAggregates, query, objectFilter, resolveCards)
      .visible
  );
}

function cardsInCell(
  networkId: string,
  tierId: Cnv1TierId,
  nodeName: string | null,
  collapseActive: boolean,
  expandedAggregates: Set<string>,
  query: string,
  objectFilter: ObjectFilter,
  resolveCards: CardsForNetwork
): { chip: Cnv1Card | null; cards: Cnv1Card[]; visible: boolean } {
  const templates = resolveCards(networkId).filter((card) => card.tier === tierId);
  const shared = templates.filter((card) => !card.perNode).filter((card) => cardMatches(card, query, objectFilter));
  const perNode = templates.filter((card) => card.perNode);
  const key = aggregateKey(networkId, tierId);
  const expanded = !collapseActive || expandedAggregates.has(key) || Boolean(nodeName);
  if (!expanded && perNode.length > 0) {
    const chipSource = cardForNode(perNode[0], nodeName ?? CNV1_NODES[0].name);
    const chipMatches = cardMatches({ ...chipSource, nodeName: undefined, label: chipSource.role }, query, objectFilter);
    return {
      chip: chipMatches ? perNode[0] : null,
      cards: shared,
      visible: chipMatches || shared.length > 0,
    };
  }
  const nodes = nodeName ? CNV1_NODES.filter((node) => node.name === nodeName) : CNV1_NODES;
  const expandedCards = perNode
    .flatMap((card) => nodes.map((node) => cardForNode(card, node.name)))
    .filter((card) => cardMatches(card, query, objectFilter));
  return { chip: null, cards: [...expandedCards, ...shared], visible: expandedCards.length > 0 || shared.length > 0 };
}

function NetworkColumn({
  network,
  focused,
  nodeName,
  collapseActive,
  expandedAggregates,
  onToggleAggregate,
  onOpenCard,
  onEditNetwork,
  query,
  objectFilter,
  selectedCardId,
  resolveCards,
}: {
  network: Cnv1Network;
  focused?: boolean;
  nodeName: string | null;
  collapseActive: boolean;
  expandedAggregates: Set<string>;
  onToggleAggregate: (key: string) => void;
  onOpenCard: (card: Cnv1Card) => void;
  onEditNetwork?: (session: TopologyEditorSession) => void;
  query: string;
  objectFilter: ObjectFilter;
  selectedCardId: string | null;
  resolveCards: CardsForNetwork;
}) {
  const session = editorFromNetwork(network);
  const networkCondition = primaryCondition(conditionsForNetwork(network.id));
  const cells = CNV1_TIERS.map((tier) => ({
    tier,
    cell: cardsInCell(
      network.id,
      tier.id,
      nodeName,
      collapseActive,
      expandedAggregates,
      query,
      objectFilter,
      resolveCards
    ),
  })).filter((entry) => entry.cell.visible);
  if (cells.length === 0) return null;
  return (
    <section
      data-network-column={network.id}
      className={`ocs-topo-explorer__column ${networkColumnModifierClass(network.kind)}${focused ? " ocs-topo-explorer__column--focused" : ""}`}
    >
      <header className="ocs-topo-explorer__column-head">
        <span className="ocs-topo-explorer__column-title">
          <span className="ocs-topo-explorer__tree-label">
            {network.label}
            {networkCondition ? (
              <ConditionTip condition={networkCondition}>
                <Label isCompact color={conditionStatusLabelColor(networkCondition.severity)}>
                  {networkCondition.statusLabel}
                </Label>
              </ConditionTip>
            ) : null}
          </span>
          {onEditNetwork && session ? (
            <EditPencil label={`Edit ${network.label}`} onEdit={() => onEditNetwork(session)} />
          ) : null}
        </span>
        <Label isCompact color={networkKindLabelColor(network.kind)}>
          {network.kind === "default" ? network.topology : `${network.kind} · ${network.topology}`}
        </Label>
        {network.namespace ? <span className="ocs-topo-explorer__ns">{network.namespace}</span> : null}
      </header>
      {cells.map(({ tier, cell }) => (
        <div key={tier.id} className="ocs-topo-explorer__column-tier">
          <h3 className="ocs-topo-explorer__tier-title">{tier.label}</h3>
          {cell.chip ? (
            <AggregateChip
              count={CNV1_SCALE_NODE_COUNT}
              role={cell.chip.role}
              flagged={conditionForChip(network.id, cell.chip.role, nodeName)}
              onToggle={() => onToggleAggregate(aggregateKey(network.id, tier.id))}
            />
          ) : (
            cell.cards.map((card) => (
              <CardButton key={card.id} card={card} selected={card.id === selectedCardId} onOpen={onOpenCard} />
            ))
          )}
          {!cell.chip && collapseActive && cell.cards.some((card) => card.perNode) ? (
            <button
              type="button"
              className="ocs-topo-explorer__collapse"
              onClick={() => onToggleAggregate(aggregateKey(network.id, tier.id))}
            >
              Collapse
            </button>
          ) : null}
        </div>
      ))}
    </section>
  );
}

function AggregateChip({
  count,
  role,
  flagged,
  onToggle,
}: {
  count: number;
  role: string;
  flagged?: DemoCondition;
  onToggle: () => void;
}) {
  const chip = (
    <button
      type="button"
      className={`ocs-topo-explorer__chip${flagged ? ` ocs-topo-explorer__chip--${flagged.severity}` : ""}`}
      onClick={onToggle}
    >
      <span>
        {count} × {role}
      </span>
      {flagged ? <StatusGlyph severity={flagged.severity} label={flagged.statusLabel} /> : null}
    </button>
  );
  if (!flagged) return chip;
  return <ConditionTip condition={flagged}>{chip}</ConditionTip>;
}

function CardButton({
  card,
  selected,
  onOpen,
}: {
  card: Cnv1Card;
  selected: boolean;
  onOpen: (card: Cnv1Card) => void;
}) {
  const flagged = primaryCondition(conditionsForCard(card));
  const cardButton = (
    <button
      type="button"
      data-topo-id={card.id}
      className={`ocs-topo-explorer__card${selected ? " ocs-topo-explorer__card--selected" : ""}${flagged ? ` ocs-topo-explorer__card--${flagged.severity}` : ""}`}
      onClick={() => onOpen(card)}
    >
      <span className="ocs-topo-explorer__card-role">
        {card.role}
        {flagged ? <StatusGlyph severity={flagged.severity} label={flagged.statusLabel} /> : null}
      </span>
      <span className="ocs-topo-explorer__card-label">{card.label}</span>
      <span className="ocs-topo-explorer__card-meta">
        {card.portCount !== undefined ? `${card.portCount} ${card.portCount === 1 ? "port" : "ports"}` : null}
        {card.portCount !== undefined && card.natCount !== undefined ? " · " : null}
        {card.natCount !== undefined ? `${card.natCount} NAT` : null}
      </span>
    </button>
  );
  if (!flagged) return cardButton;
  return <ConditionTip condition={flagged}>{cardButton}</ConditionTip>;
}

function DetailDrawer({
  drawer,
  tab,
  onTabChange,
  onClose,
  onOpenCard,
  onOpenPhysical,
  onEditNetwork,
  resolveCards,
  resolveNetwork,
  sessionRecordByNetworkId,
}: {
  drawer: ExplorerDrawer;
  tab: string;
  onTabChange: (tab: string) => void;
  onClose: () => void;
  onOpenCard: (card: Cnv1Card) => void;
  onOpenPhysical: (item: Cnv1PhysicalItem) => void;
  onEditNetwork?: (session: TopologyEditorSession) => void;
  resolveCards: CardsForNetwork;
  resolveNetwork: (id: string) => Cnv1Network | undefined;
  sessionRecordByNetworkId: Map<string, UdnRecord>;
}) {
  const title =
    drawer.type === "card"
      ? drawer.card.label
      : drawer.type === "physical"
        ? drawer.item.label
        : drawer.condition.object;
  const subtitle =
    drawer.type === "card"
      ? readableRole(drawer.card)
      : drawer.type === "physical"
        ? `${drawer.item.kind} · ${drawer.item.nodeName}`
        : drawer.condition.title;
  const relationships =
    drawer.type === "card" ? (
      <CardRelationships
        card={drawer.card}
        onOpenCard={onOpenCard}
        resolveCards={resolveCards}
        resolveNetwork={resolveNetwork}
      />
    ) : drawer.type === "physical" ? (
      <PhysicalRelationships item={drawer.item} onOpenPhysical={onOpenPhysical} />
    ) : null;
  return (
    <>
      <DrawerHead>
        <div>
          <Title headingLevel="h3" size="md">
            {title}
          </Title>
          <span className="ocs-topo-explorer__ns">{subtitle}</span>
        </div>
        <DrawerActions>
          <DrawerCloseButton onClose={onClose} />
        </DrawerActions>
      </DrawerHead>
      <DrawerPanelBody>
        <Tabs activeKey={tab} onSelect={(_event, key) => onTabChange(String(key))} aria-label="Object details">
          <Tab eventKey="overview" title={<TabTitleText>Overview</TabTitleText>}>
            {drawer.type === "card" ? (
              <CardOverview card={drawer.card} onEditNetwork={onEditNetwork} />
            ) : drawer.type === "physical" ? (
              <PhysicalOverview item={drawer.item} />
            ) : (
              <ConditionOverview condition={drawer.condition} onEditNetwork={onEditNetwork} />
            )}
          </Tab>
          {relationships ? (
            <Tab eventKey="relationships" title={<TabTitleText>Relationships</TabTitleText>}>
              {relationships}
            </Tab>
          ) : null}
          {drawer.type === "card" && drawer.card.portCount !== undefined ? (
            <Tab eventKey="ports" title={<TabTitleText>Ports</TabTitleText>}>
              <PortsTable card={drawer.card} />
            </Tab>
          ) : null}
          {drawer.type === "card" && drawer.card.role === "Node switch" ? (
            <Tab eventKey="policy" title={<TabTitleText>Policy</TabTitleText>}>
              <PolicyTable
                onEdit={
                  onEditNetwork
                    ? (name, namespace) =>
                        onEditNetwork({
                          kind: "network-policy",
                          mode: "edit",
                          initialName: name,
                          initialNamespace: namespace,
                        })
                    : undefined
                }
              />
            </Tab>
          ) : null}
          {drawer.type === "card" && drawer.card.natCount !== undefined ? (
            <Tab eventKey="services" title={<TabTitleText>Services</TabTitleText>}>
              <NatTable card={drawer.card} />
            </Tab>
          ) : null}
          {drawer.type === "condition" ? null : (
            <Tab eventKey="config" title={<TabTitleText>Config</TabTitleText>}>
              {drawer.type === "card" ? (
                <CardConfig
                  card={drawer.card}
                  onEditNetwork={onEditNetwork}
                  resolveNetwork={resolveNetwork}
                  sessionRecord={sessionRecordByNetworkId.get(drawer.card.networkId)}
                />
              ) : drawer.type === "physical" ? (
                <PhysicalConfig
                  item={drawer.item}
                  resolveNetwork={resolveNetwork}
                  sessionRecord={
                    drawer.item.networkId ? sessionRecordByNetworkId.get(drawer.item.networkId) : undefined
                  }
                  onEditNetwork={onEditNetwork}
                />
              ) : null}
            </Tab>
          )}
        </Tabs>
      </DrawerPanelBody>
    </>
  );
}

function CardOverview({
  card,
  onEditNetwork,
}: {
  card: Cnv1Card;
  onEditNetwork?: (session: TopologyEditorSession) => void;
}) {
  const network = networkById(card.networkId);
  const session = network ? editorFromNetwork(network) : null;
  const flagged = primaryCondition(conditionsForCard(card));
  return (
    <div className="ocs-topo-explorer__drawer-body">
      {flagged ? <ConditionAlert condition={flagged} /> : null}
      <DescriptionList isCompact>
        <DescriptionListGroup>
          <DescriptionListTerm>Role</DescriptionListTerm>
          <DescriptionListDescription>{card.role}</DescriptionListDescription>
        </DescriptionListGroup>
        <DescriptionListGroup>
          <DescriptionListTerm>
            <span className="ocs-topo-explorer__term">
              Network
              {onEditNetwork && session ? <EditPencil label={`Edit ${network?.label ?? "network"}`} onEdit={() => onEditNetwork(session)} /> : null}
            </span>
          </DescriptionListTerm>
          <DescriptionListDescription>
            {network?.label}
            {network?.namespace ? ` (${network.namespace})` : ""}
            {network ? ` · ${network.topology}` : ""}
          </DescriptionListDescription>
        </DescriptionListGroup>
        {card.nodeName ? (
          <DescriptionListGroup>
            <DescriptionListTerm>Node</DescriptionListTerm>
            <DescriptionListDescription>{card.nodeName}</DescriptionListDescription>
          </DescriptionListGroup>
        ) : null}
        {card.portCount !== undefined ? (
          <DescriptionListGroup>
            <DescriptionListTerm>Ports</DescriptionListTerm>
            <DescriptionListDescription>{card.portCount}</DescriptionListDescription>
          </DescriptionListGroup>
        ) : null}
        {card.natCount !== undefined ? (
          <DescriptionListGroup>
            <DescriptionListTerm>NAT rules</DescriptionListTerm>
            <DescriptionListDescription>{card.natCount}</DescriptionListDescription>
          </DescriptionListGroup>
        ) : null}
        {card.addresses?.length ? (
          <DescriptionListGroup>
            <DescriptionListTerm>Addresses</DescriptionListTerm>
            <DescriptionListDescription>{card.addresses.join(", ")}</DescriptionListDescription>
          </DescriptionListGroup>
        ) : null}
        <DescriptionListGroup>
          <DescriptionListTerm>Detail</DescriptionListTerm>
          <DescriptionListDescription>{card.detail}</DescriptionListDescription>
        </DescriptionListGroup>
      </DescriptionList>
    </div>
  );
}

function PhysicalCard({
  item,
  selected,
  onOpen,
}: {
  item: Cnv1PhysicalItem;
  selected: boolean;
  onOpen: (item: Cnv1PhysicalItem) => void;
}) {
  const flagged = conditionForPhysical(item);
  const button = (
    <button
      type="button"
      data-topo-id={item.id}
      className={`ocs-topo-explorer__card${selected ? " ocs-topo-explorer__card--selected" : ""}${flagged ? ` ocs-topo-explorer__card--${flagged.severity}` : ""}`}
      onClick={() => onOpen(item)}
    >
      <span className="ocs-topo-explorer__card-role">
        {item.kind}
        {flagged ? <StatusGlyph severity={flagged.severity} label={flagged.statusLabel} /> : null}
      </span>
      <span className="ocs-topo-explorer__card-label">{item.label}</span>
    </button>
  );
  if (!flagged) return button;
  return <ConditionTip condition={flagged}>{button}</ConditionTip>;
}

function PhysicalOverview({ item }: { item: Cnv1PhysicalItem }) {
  const flagged = conditionForPhysical(item);
  return (
    <div className="ocs-topo-explorer__drawer-body">
      {flagged ? <ConditionAlert condition={flagged} /> : null}
      <DescriptionList isCompact>
        <DescriptionListGroup>
          <DescriptionListTerm>Node</DescriptionListTerm>
          <DescriptionListDescription>{item.nodeName}</DescriptionListDescription>
        </DescriptionListGroup>
        <DescriptionListGroup>
          <DescriptionListTerm>Configured by</DescriptionListTerm>
          <DescriptionListDescription>{item.configuredBy}</DescriptionListDescription>
        </DescriptionListGroup>
        <DescriptionListGroup>
          <DescriptionListTerm>Detail</DescriptionListTerm>
          <DescriptionListDescription>{item.detail}</DescriptionListDescription>
        </DescriptionListGroup>
      </DescriptionList>
    </div>
  );
}

function readableRole(card: Cnv1Card): string {
  const role = card.role === "Layer2 switch" ? "Layer 2 switch" : card.role;
  if (card.perNode && card.nodeName) return `${role} on ${card.nodeName}`;
  if (card.perNode) return `${role} on each node`;
  return role;
}

function hopWhy(card: Cnv1Card, networkLabel: string): string {
  switch (card.role) {
    case "External switch":
      return `The north edge of ${networkLabel}. Traffic meets the node's external bridge here.`;
    case "Gateway router":
      return `Routes ${networkLabel} for this node, including NAT.`;
    case "Join switch":
      return "Joins the gateway router to the cluster router on this node.";
    case "Transit switch":
      return "Carries traffic between nodes on this network.";
    case "Transit router":
      return "Connects each node's gateway to the shared Layer 2 switch.";
    case "Cluster router":
      return `The distributed router for ${networkLabel}.`;
    case "Node switch":
      return "Where pods and virtual machines on this node attach.";
    case "Layer2 switch":
      return "The shared switch workloads attach to. Every node uses this one switch.";
    case "Localnet switch":
      return `Bridges ${networkLabel} onto the node. Which bridge it uses is not in this snapshot.`;
    default:
      return card.detail;
  }
}

function placeLine(selected: Cnv1Card, other: Cnv1Card): string {
  if (other.id === selected.id) return "This object.";
  const selectedTier = CNV1_TIERS.findIndex((tier) => tier.id === selected.tier);
  const otherTier = CNV1_TIERS.findIndex((tier) => tier.id === other.tier);
  if (otherTier < selectedTier) return "North of this object, toward the physical network.";
  if (otherTier > selectedTier) return "South of this object, toward the workloads.";
  return "Beside this object, on the same part of the path.";
}

function pathForCard(card: Cnv1Card, resolveCards: CardsForNetwork): Cnv1Card[] {
  const templateId = card.id.replace(/@.+$/, "");
  return CNV1_TIERS.flatMap((tier) =>
    resolveCards(card.networkId)
      .filter((other) => other.tier === tier.id)
      .map((other) => {
        const presented = other.perNode && card.nodeName ? cardForNode(other, card.nodeName) : other;
        if (other.id === templateId) return { ...presented, id: card.id };
        return presented;
      })
  );
}

function CardRelationships({
  card,
  onOpenCard,
  resolveCards,
  resolveNetwork,
}: {
  card: Cnv1Card;
  onOpenCard: (card: Cnv1Card) => void;
  resolveCards: CardsForNetwork;
  resolveNetwork: (id: string) => Cnv1Network | undefined;
}) {
  const network = resolveNetwork(card.networkId);
  const networkLabel = network?.label ?? "this network";
  const path = pathForCard(card, resolveCards);
  if (path.length <= 1) {
    return (
      <p className="ocs-topo-explorer__drawer-body">
        {readableRole(card)} is the only object drawn for {networkLabel}. {hopWhy(card, networkLabel)}
      </p>
    );
  }
  return (
    <div className="ocs-topo-explorer__drawer-body">
      <p className="ocs-topo-explorer__hop-intro">
        Path for {networkLabel}, from the physical network at the top to the workloads at the bottom.
      </p>
      <ol className="ocs-topo-explorer__hops">
        {path.map((other) => {
          const here = other.id === card.id;
          return (
            <li key={other.id} className={here ? "ocs-topo-explorer__hop ocs-topo-explorer__hop--here" : "ocs-topo-explorer__hop"}>
              {here ? (
                <span className="ocs-topo-explorer__hop-title">{readableRole(other)}</span>
              ) : (
                <Button variant="link" isInline onClick={() => onOpenCard(other)}>
                  {readableRole(other)}
                </Button>
              )}
              <p className="ocs-topo-explorer__hop-why">
                {placeLine(card, other)} {hopWhy(other, networkLabel)}
              </p>
              <p className="ocs-topo-explorer__hop-name">{other.label}</p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function physicalWhy(item: Cnv1PhysicalItem): string {
  if (item.label === "br-ex") {
    return "External bridge. Traffic leaves the node through here. The uplink interface name is not in the snapshot.";
  }
  if (item.label === "br-int") return "Integration bridge. OVN attaches workload traffic here.";
  if (item.label === "ovn-k8s-mp0") return "Management port on the integration bridge.";
  if (item.lane === "networks") return `${item.label} is attached on this node.`;
  return item.detail;
}

function PhysicalRelationships({
  item,
  onOpenPhysical,
}: {
  item: Cnv1PhysicalItem;
  onOpenPhysical: (item: Cnv1PhysicalItem) => void;
}) {
  const items = physicalItemsForNode(item.nodeName);
  return (
    <div className="ocs-topo-explorer__drawer-body">
      <p className="ocs-topo-explorer__hop-intro">
        On {item.nodeName}, from the bridges down to the networks attached on this node.
      </p>
      <ol className="ocs-topo-explorer__hops">
        <li className="ocs-topo-explorer__hop">
          <span className="ocs-topo-explorer__hop-title">Physical interface</span>
          <p className="ocs-topo-explorer__hop-why">The interface name is not in the cnv-1 snapshot.</p>
        </li>
        {items.map((other) => {
          const here = other.id === item.id;
          return (
            <li key={other.id} className={here ? "ocs-topo-explorer__hop ocs-topo-explorer__hop--here" : "ocs-topo-explorer__hop"}>
              {here ? (
                <span className="ocs-topo-explorer__hop-title">
                  {other.kind} {other.label}
                </span>
              ) : (
                <Button variant="link" isInline onClick={() => onOpenPhysical(other)}>
                  {other.kind} {other.label}
                </Button>
              )}
              <p className="ocs-topo-explorer__hop-why">{here ? `This object. ${physicalWhy(other)}` : physicalWhy(other)}</p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function InsightsTable({
  conditions,
  onOpen,
}: {
  conditions: DemoCondition[];
  onOpen: (condition: DemoCondition) => void;
}) {
  if (conditions.length === 0) {
    return (
      <SnapshotNote
        title="No insights"
        body="Nothing is flagged on this selection. Demo conditions are attached only where a named workload or a known migration mismatch already exists."
      />
    );
  }
  return (
    <div className="ocs-topo-explorer__note">
      <table className="ocs-topo-explorer__table">
        <thead>
          <tr>
            <th>Status</th>
            <th>Object</th>
            <th>Where</th>
            <th>What is wrong</th>
          </tr>
        </thead>
        <tbody>
          {conditions.map((condition) => (
            <tr key={condition.id}>
              <td>
                <StatusGlyph severity={condition.severity} label={condition.statusLabel} />
              </td>
              <td>
                <Button variant="link" isInline onClick={() => onOpen(condition)}>
                  {condition.object}
                </Button>
              </td>
              <td>{condition.where}</td>
              <td>{condition.detail}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ConditionOverview({
  condition,
  onEditNetwork,
}: {
  condition: DemoCondition;
  onEditNetwork?: (session: TopologyEditorSession) => void;
}) {
  const session: TopologyEditorSession | null =
    condition.id === "mtu-mismatch"
      ? {
          kind: "multi-network-policy",
          mode: "edit",
          initialName: "migrated-nsx-web",
          initialNamespace: "tenant-a",
        }
      : null;
  return (
    <div className="ocs-topo-explorer__drawer-body">
      <ConditionAlert condition={condition} />
      <DescriptionList isCompact>
        <DescriptionListGroup>
          <DescriptionListTerm>
            <span className="ocs-topo-explorer__term">
              Object
              {onEditNetwork && session ? (
                <EditPencil label={`Edit ${condition.object}`} onEdit={() => onEditNetwork(session)} />
              ) : null}
            </span>
          </DescriptionListTerm>
          <DescriptionListDescription>{condition.object}</DescriptionListDescription>
        </DescriptionListGroup>
        <DescriptionListGroup>
          <DescriptionListTerm>Where</DescriptionListTerm>
          <DescriptionListDescription>{condition.where}</DescriptionListDescription>
        </DescriptionListGroup>
        <DescriptionListGroup>
          <DescriptionListTerm>What is wrong</DescriptionListTerm>
          <DescriptionListDescription>{condition.detail}</DescriptionListDescription>
        </DescriptionListGroup>
      </DescriptionList>
    </div>
  );
}

function SnapshotNote({ title, body }: { title: string; body: string }) {
  return (
    <div className="ocs-topo-explorer__note">
      <h3 className="ocs-topo-explorer__heading">{title}</h3>
      <p className="ocs-topo-explorer__empty">{body}</p>
    </div>
  );
}

function NetworkCatalog({
  networks,
  sessionOverlayIds,
  query,
  onOpen,
  onEditNetwork,
}: {
  networks: Cnv1Network[];
  sessionOverlayIds: Set<string>;
  query: string;
  onOpen: (networkId: string) => void;
  onEditNetwork?: (session: TopologyEditorSession) => void;
}) {
  const needle = query.toLowerCase();
  const rows = networks.filter((network) => {
    if (!needle) return true;
    return `${network.label} ${network.kind} ${network.topology} ${network.namespace ?? ""}`.toLowerCase().includes(needle);
  });
  if (rows.length === 0) return <p className="ocs-topo-explorer__empty">No networks match.</p>;
  return (
    <div className="ocs-topo-explorer__catalog">
      <OcsPrototypeListTable ariaLabel="Networks">
        <Thead>
          <Tr>
            <Th>Name</Th>
            <Th>Kind</Th>
            <Th>Topology</Th>
            <Th>Namespace</Th>
            <Th aria-label="Actions" />
          </Tr>
        </Thead>
        <Tbody>
          {rows.map((network) => {
            const session = editorFromNetwork(network);
            return (
              <Tr key={network.id}>
                <Td dataLabel="Name">
                  <span className="ocs-topo-explorer__term">
                    <Button variant="link" isInline onClick={() => onOpen(network.id)}>
                      {network.label}
                    </Button>
                    {sessionOverlayIds.has(network.id) ? (
                      <Label color="purple" isCompact>
                        This session
                      </Label>
                    ) : null}
                  </span>
                </Td>
                <Td dataLabel="Kind">{network.kind === "default" ? "Cluster default" : network.kind}</Td>
                <Td dataLabel="Topology">{network.topology}</Td>
                <Td dataLabel="Namespace">{network.namespace ?? "—"}</Td>
                <Td dataLabel="Actions">
                  {onEditNetwork && session ? (
                    <EditPencil
                      label={`Edit ${network.label}`}
                      onEdit={() => onEditNetwork(session)}
                    />
                  ) : null}
                </Td>
              </Tr>
            );
          })}
        </Tbody>
      </OcsPrototypeListTable>
    </div>
  );
}

function NetworkDetails({
  networkId,
  sessionRecord,
  onEditNetwork,
  onOpenList,
  resolveNetwork,
  resolveCards,
}: {
  networkId: string;
  sessionRecord?: UdnRecord;
  onEditNetwork?: (session: TopologyEditorSession) => void;
  onOpenList?: (record: UdnRecord) => void;
  resolveNetwork: (id: string) => Cnv1Network | undefined;
  resolveCards: CardsForNetwork;
}) {
  const network = resolveNetwork(networkId);
  if (!network) return null;
  const session = editorFromNetwork(network);
  const cards = resolveCards(network.id);
  return (
    <div className="ocs-topo-explorer__note">
      <DescriptionList isCompact>
        <DescriptionListGroup>
          <DescriptionListTerm>
            <span className="ocs-topo-explorer__term">
              Kind
              {onEditNetwork && session ? (
                <EditPencil label={`Edit ${network.label}`} onEdit={() => onEditNetwork(session)} />
              ) : null}
            </span>
          </DescriptionListTerm>
          <DescriptionListDescription>{network.kind === "default" ? "Cluster default" : network.kind}</DescriptionListDescription>
        </DescriptionListGroup>
        <DescriptionListGroup>
          <DescriptionListTerm>Topology</DescriptionListTerm>
          <DescriptionListDescription>{network.topology}</DescriptionListDescription>
        </DescriptionListGroup>
        {network.namespace ? (
          <DescriptionListGroup>
            <DescriptionListTerm>Namespace</DescriptionListTerm>
            <DescriptionListDescription>{network.namespace}</DescriptionListDescription>
          </DescriptionListGroup>
        ) : null}
        <DescriptionListGroup>
          <DescriptionListTerm>Objects on the graph</DescriptionListTerm>
          <DescriptionListDescription>{cards.map((card) => card.role).join(", ")}</DescriptionListDescription>
        </DescriptionListGroup>
        {sessionRecord ? (
          <DescriptionListGroup>
            <DescriptionListTerm>Source</DescriptionListTerm>
            <DescriptionListDescription>
              Created in this browser session. The ladder column uses illustrative OVN object names, not the cnv-1
              capture.
            </DescriptionListDescription>
          </DescriptionListGroup>
        ) : null}
      </DescriptionList>
      {sessionRecord ? (
        <Button className="pf-v6-u-mt-md" variant="primary" onClick={() => onOpenList?.(sessionRecord)}>
          Open in UserDefinedNetworks
        </Button>
      ) : null}
    </div>
  );
}

function PlacementTable({
  networkId,
  resolveNetwork,
}: {
  networkId: string;
  resolveNetwork: (id: string) => Cnv1Network | undefined;
}) {
  const network = resolveNetwork(networkId);
  if (!network) return null;
  const sessionCreated = isSessionNetworkId(networkId);
  const localnet = network.topology === "Localnet";
  return (
    <div className="ocs-topo-explorer__note">
      {sessionCreated ? (
        <p className="ocs-topo-explorer__empty">
          Placement for networks created this session is illustrative. All nodes reuse the collapsed ladder shape until
          you assign placement in a future release.
        </p>
      ) : localnet ? (
        <p className="ocs-topo-explorer__empty">
          {network.label} has a cluster-wide localnet switch in the snapshot. Which nodes have a bridge mapping is not
          captured, so this table does not mark nodes as unwired.
        </p>
      ) : (
        <p className="ocs-topo-explorer__empty">
          cnv-1 is the captured zone. The other nodes reuse that shape with the node name swapped.
        </p>
      )}
      <table className="ocs-topo-explorer__table">
        <thead>
          <tr>
            <th>Node</th>
            <th>Source</th>
            <th>Wired</th>
          </tr>
        </thead>
        <tbody>
          {CNV1_NODES.map((node) => (
            <tr key={node.name}>
              <td>{node.name}</td>
              <td>{node.name === "cnv-1" ? "OVN snapshot" : "Example"}</td>
              <td>{localnet ? "Unknown" : "Yes"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CardConfig({
  card,
  onEditNetwork,
  resolveNetwork,
  sessionRecord,
}: {
  card: Cnv1Card;
  onEditNetwork?: (session: TopologyEditorSession) => void;
  resolveNetwork: (id: string) => Cnv1Network | undefined;
  sessionRecord?: UdnRecord;
}) {
  const network = resolveNetwork(card.networkId);
  const session = network ? editorFromNetwork(network) : null;
  const rows = logicalObjectConfigRows(card, network, sessionRecord);
  return (
    <div className="ocs-topo-explorer__drawer-body">
      <DescriptionList isCompact>
        {rows.map((row) => (
          <DescriptionListGroup key={row.term}>
            <DescriptionListTerm>
              {row.term === "Kubernetes owner" ? (
                <span className="ocs-topo-explorer__term">
                  {row.term}
                  {onEditNetwork && session ? (
                    <EditPencil label={`Edit ${network?.label ?? "network"}`} onEdit={() => onEditNetwork(session)} />
                  ) : null}
                </span>
              ) : (
                row.term
              )}
            </DescriptionListTerm>
            <DescriptionListDescription>{row.description}</DescriptionListDescription>
          </DescriptionListGroup>
        ))}
        {card.addresses?.length ? (
          <DescriptionListGroup>
            <DescriptionListTerm>Gateway addresses</DescriptionListTerm>
            <DescriptionListDescription>{card.addresses.join(", ")}</DescriptionListDescription>
          </DescriptionListGroup>
        ) : null}
      </DescriptionList>
    </div>
  );
}

function PhysicalConfig({
  item,
  resolveNetwork,
  sessionRecord,
  onEditNetwork,
}: {
  item: Cnv1PhysicalItem;
  resolveNetwork: (id: string) => Cnv1Network | undefined;
  sessionRecord?: UdnRecord;
  onEditNetwork?: (session: TopologyEditorSession) => void;
}) {
  const network = item.networkId ? resolveNetwork(item.networkId) : undefined;
  const rows = physicalConfigRows(item, network, sessionRecord);
  const session = network ? editorFromNetwork(network) : null;
  return (
    <div className="ocs-topo-explorer__drawer-body">
      <DescriptionList isCompact>
        {rows.map((row) => (
          <DescriptionListGroup key={row.term}>
            <DescriptionListTerm>
              {row.term === "Kubernetes owner" && onEditNetwork && session ? (
                <span className="ocs-topo-explorer__term">
                  {row.term}
                  <EditPencil label={`Edit ${network?.label ?? "network"}`} onEdit={() => onEditNetwork(session)} />
                </span>
              ) : (
                row.term
              )}
            </DescriptionListTerm>
            <DescriptionListDescription>{row.description}</DescriptionListDescription>
          </DescriptionListGroup>
        ))}
      </DescriptionList>
    </div>
  );
}

function PortsTable({ card }: { card: Cnv1Card }) {
  const rows = attachmentsForCard(card);
  if (rows.length === 0) {
    return (
      <p className="ocs-topo-explorer__drawer-body">
        {card.portCount} logical {card.portCount === 1 ? "port" : "ports"}. None of them are named pods in this prototype.
      </p>
    );
  }
  return (
    <div className="ocs-topo-explorer__drawer-body">
      <table className="ocs-topo-explorer__table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Kind</th>
            <th>Namespace</th>
            <th>IP</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.name}>
              <td>{row.name}</td>
              <td>{row.kind}</td>
              <td>{row.namespace}</td>
              <td>{row.ip}</td>
              <td>
                {row.status === "Failed" ? (
                  <StatusGlyph severity="danger" label="Failed" />
                ) : (
                  "Running"
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PolicyTable({ onEdit }: { onEdit?: (name: string, namespace: string) => void }) {
  return (
    <div className="ocs-topo-explorer__drawer-body">
      <table className="ocs-topo-explorer__table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Namespace</th>
            <th>Pod selector</th>
            <th>
              <span className="pf-v6-u-screen-reader">Edit</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {NAMED_POLICIES.map((policy) => (
            <tr key={policy.name}>
              <td>{policy.name}</td>
              <td>{policy.namespace}</td>
              <td>{policy.selector}</td>
              <td>
                {onEdit ? (
                  <EditPencil label={`Edit ${policy.name}`} onEdit={() => onEdit(policy.name, policy.namespace)} />
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function NatTable({ card }: { card: Cnv1Card }) {
  const external = card.addresses?.[0];
  const logical = card.addresses?.[1];
  return (
    <div className="ocs-topo-explorer__drawer-body">
      <table className="ocs-topo-explorer__table">
        <thead>
          <tr>
            <th>Type</th>
            <th>External</th>
            <th>Logical</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>SNAT</td>
            <td>{external ?? "Not listed"}</td>
            <td>{logical ?? "Not listed"}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
