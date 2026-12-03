import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import { Link, useNavigate } from "react-router";
import {
  Alert,
  AlertActionLink,
  Button,
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  Flex,
  Drawer,
  DrawerActions,
  DrawerCloseButton,
  DrawerContent,
  DrawerContentBody,
  DrawerHead,
  DrawerPanelBody,
  DrawerPanelContent,
  FormSelect,
  FormSelectOption,
  Label,
  LabelGroup,
  MenuToggle,
  TextInput,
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
import CheckCircleIcon from "@patternfly/react-icons/dist/esm/icons/check-circle-icon";
import ExclamationCircleIcon from "@patternfly/react-icons/dist/esm/icons/exclamation-circle-icon";
import ExclamationTriangleIcon from "@patternfly/react-icons/dist/esm/icons/exclamation-triangle-icon";
import NetworkIcon from "@patternfly/react-icons/dist/esm/icons/network-icon";
import PencilAltIcon from "@patternfly/react-icons/dist/esm/icons/pencil-alt-icon";
import GripVerticalIcon from "@patternfly/react-icons/dist/esm/icons/grip-vertical-icon";
import ServerIcon from "@patternfly/react-icons/dist/esm/icons/server-icon";
import NmStateCapabilityInlineAlert from "../NmStateCapabilityInlineAlert";
import NmStateOperatorBlockedState from "../NmStateOperatorBlockedState";
import { useNmStateDependencyBlocked } from "../useNmStateDependencyBlocked";
import {
  readStoredDrawerWidth,
  storeDrawerWidth,
  TOPO_EXPLORER_DRAWER_WIDTH_KEY,
} from "./topologyDrawerResize";
import {
  initialCollapsedTierSections,
  initialCollapseRepeats,
  initialExpandedAggregates,
  initialFullyExpandedAggregates,
  initialNetworkColumnOrder,
  initialTopologyHealthFilter,
  writeStoredHealthFilter,
  writeTopologyExplorerLayout,
} from "./topologyExplorerLayout";
import {
  mergeNetworkColumnOrder,
  reorderNetworkColumns,
  sortNetworksByColumnOrder,
} from "./topologyExplorerColumnOrder";
import {
  healthFilterLabel,
  healthMatchesFilter,
  isTopologyHealthFilter,
  TOPOLOGY_HEALTH_FILTER_OPTIONS,
  type ObjectHealthStatus,
  type TopologyHealthFilter,
} from "./topologyHealthFilter";
import {
  cardMatchesTopologySearch,
  emptyTopologySearchCriteria,
  TOPOLOGY_OBJECT_ROLE_OPTIONS,
  topologySearchChipLabels,
  topologySearchIsActive,
  type TopologySearchCriteria,
} from "./topologyExplorerSearch";
import AngleDownIcon from "@patternfly/react-icons/dist/esm/icons/angle-down-icon";
import AngleRightIcon from "@patternfly/react-icons/dist/esm/icons/angle-right-icon";
import FilterIcon from "@patternfly/react-icons/dist/esm/icons/filter-icon";
import { Tbody, Td, Th, Thead, Tr } from "@patternfly/react-table";
import { OcsPrototypeListTable } from "../../../components/dataView/OcsPrototypeListTable";
import {
  CNV1_AGGREGATE_PREVIEW_NODES,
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
import { nadDetailPath, udnDetailPath } from "../networkingMockData";
import {
  applySnapshotNetworkPatch,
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
import { appendConnectivityCards } from "./topologyConnectivityLadder";
import {
  cardMatchesResourceFilter,
  isTopologyResourceFilter,
  networkMatchesResourceFilter,
  resourceFilterLabel,
  TOPOLOGY_RESOURCE_FILTER_OPTIONS,
  type TopologyResourceFilter,
} from "./topologyResourceFilters";

const CONNECTIVITY_ROLES = new Set(["Service", "Route", "NetworkPolicy", "MultiNetworkPolicy"]);

function editorFromConnectivityCard(card: Cnv1Card): TopologyEditorSession | null {
  if (!CONNECTIVITY_ROLES.has(card.role)) return null;
  if (card.role === "Service") {
    return { kind: "service", mode: "edit", initialName: card.label, initialNamespace: card.namespace };
  }
  if (card.role === "Route") {
    return { kind: "route", mode: "edit", initialName: card.label, initialNamespace: card.namespace };
  }
  if (card.role === "MultiNetworkPolicy") {
    return { kind: "multi-network-policy", mode: "edit", initialName: card.label, initialNamespace: card.namespace };
  }
  if (card.role === "NetworkPolicy") {
    return { kind: "network-policy", mode: "edit", initialName: card.label, initialNamespace: card.namespace };
  }
  return null;
}

function editorForCard(card: Cnv1Card, network: Cnv1Network | undefined): TopologyEditorSession | null {
  return editorFromConnectivityCard(card) ?? (network ? editorFromNetwork(network) : null);
}

function editorFromNetwork(network: Cnv1Network): TopologyEditorSession | null {
  if (network.kind === "UDN") {
    return {
      kind: "user-defined-network",
      mode: "edit",
      initialName: network.label,
      initialNamespace: network.namespace,
      sourceNetworkId: network.id,
    };
  }
  if (network.kind === "CUDN") {
    return {
      kind: "cluster-user-defined-network",
      mode: "edit",
      initialName: network.label,
      sourceNetworkId: network.id,
    };
  }
  return null;
}

const NAD_LIST_PATH = "/networking/networkattachmentdefinitions";

function conditionReviewPath(
  condition: DemoCondition,
  resolveNetwork: (id: string) => Cnv1Network | undefined
): string | null {
  if (condition.networkId) {
    const network = resolveNetwork(condition.networkId);
    return network ? explorerNetworkListPath(network) : null;
  }
  return null;
}

function conditionReviewLabel(
  condition: DemoCondition,
  resolveNetwork: (id: string) => Cnv1Network | undefined
): string {
  if (condition.networkId) {
    return resolveNetwork(condition.networkId)?.label ?? condition.object;
  }
  return condition.object;
}

type ExplorerSelection =
  | { type: "cluster" }
  | { type: "network"; networkId: string }
  | { type: "node"; nodeName: string };

type ExplorerDrawer =
  | { type: "card"; card: Cnv1Card }
  | { type: "physical"; item: Cnv1PhysicalItem }
  | { type: "condition"; condition: DemoCondition }
  | { type: "network"; networkId: string };

const NMSTATE_NODE_GATE_ID = "node:nmstate-gate";

function topologyDrawerNeedsNmState(drawer: ExplorerDrawer): boolean {
  if (drawer.type === "physical") return true;
  if (drawer.type === "card") return Boolean(drawer.card.nodeName);
  return false;
}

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
    title: "MTU mismatch on secondary network",
    object: "machinenet",
    where: "NAD machinenet · tenant-a",
    networkId: "machinenet",
    detail: "machinenet expects MTU 1500. The host interface is MTU 9000. Traffic can drop where they disagree.",
    remedy:
      "This is a localnet CUDN, so the NetworkAttachmentDefinition MTU has to match the secondary interface. Set machinenet to 9000, or set the interface to 1500. Workloads on machinenet reported the mismatch. They do not set the MTU.",
    docHref:
      "https://docs.redhat.com/en/documentation/openshift_container_platform/4.22/html/multiple_networks/secondary-networks",
  },
];

type DemoInsightRule = {
  id: string;
  name: string;
  severity: "danger" | "warning";
  scope: string;
  summary: string;
};

const DEMO_INSIGHT_RULES: DemoInsightRule[] = [
  {
    id: "pod-attach",
    name: "Pod port attach refused",
    severity: "danger",
    scope: "Cluster default · worker nodes",
    summary: "Fires when a pod fails to attach to the default pod network (ovnkube-node events).",
  },
  {
    id: "nad-mtu",
    name: "NAD MTU mismatch",
    severity: "warning",
    scope: "Localnet CUDN",
    summary: "Compares NAD MTU with NMState-reported interface MTU when NMState is installed.",
  },
  {
    id: "gateway-dr",
    name: "Gateway router not fully programmed",
    severity: "warning",
    scope: "OVN northbound",
    summary: "Fires when a gateway router is not fully programmed in OVN northbound.",
  },
];

function networkMatchesHealthFilter(networkId: string, healthFilter: TopologyHealthFilter): boolean {
  if (healthFilter === "all") return true;
  const condition = primaryCondition(conditionsForNetwork(networkId));
  const status = objectHealthFromCondition(condition).status;
  return healthMatchesFilter(status, healthFilter);
}

function explorerNetworkListPath(network: Cnv1Network, sessionRecord?: UdnRecord): string | null {
  if (sessionRecord) return udnDetailPath(sessionRecord);
  if (network.kind === "CUDN") {
    return `/networking/userdefinednetworks/cluster/${encodeURIComponent(network.label)}`;
  }
  if (network.kind === "UDN" && network.namespace) {
    return `/networking/userdefinednetworks/${encodeURIComponent(network.namespace)}/${encodeURIComponent(network.label)}`;
  }
  return null;
}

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
  if (condition.id === "mtu-mismatch") {
    return {
      kind: "network-attachment-definition",
      mode: "edit",
      initialName: "machinenet",
      initialNamespace: "tenant-a",
    };
  }
  return null;
}

type ConditionActionApi = {
  viewPorts: (condition: DemoCondition) => void;
  reviewPath: (condition: DemoCondition) => string | null;
  reviewLabel: (condition: DemoCondition) => string;
};

const ConditionActionsContext = createContext<ConditionActionApi>({
  viewPorts: () => undefined,
  reviewPath: () => null,
  reviewLabel: (condition) => condition.object,
});

function ConditionActionButtons({
  condition,
  variant,
}: {
  condition: DemoCondition;
  variant: "alert" | "tip";
}) {
  const { viewPorts, reviewPath, reviewLabel } = useContext(ConditionActionsContext);
  const ports = cardForCondition(condition);
  const reviewTarget = reviewPath(condition);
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
        {reviewTarget ? (
          <AlertActionLink component={Link} to={reviewTarget}>
            Review {reviewLabel(condition)}
          </AlertActionLink>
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
      {reviewTarget ? (
        <Button variant="link" isInline component={Link} to={reviewTarget} className="ocs-topo-explorer__tip-action">
          Review {reviewLabel(condition)}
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

function objectHealthFromCondition(condition?: DemoCondition): { status: ObjectHealthStatus; ariaLabel: string } {
  if (!condition) {
    return { status: "success", ariaLabel: "Healthy" };
  }
  const detail = `${condition.statusLabel}: ${condition.title}`;
  if (condition.severity === "danger") {
    return { status: "danger", ariaLabel: detail };
  }
  return { status: "warning", ariaLabel: detail };
}

function CardStatusIcon({ status, ariaLabel }: { status: ObjectHealthStatus; ariaLabel: string }) {
  const Icon =
    status === "success"
      ? CheckCircleIcon
      : status === "warning"
        ? ExclamationTriangleIcon
        : ExclamationCircleIcon;
  return (
    <span className={`ocs-topo-explorer__card-status ocs-topo-explorer__card-status--${status}`} role="img" aria-label={ariaLabel}>
      <Icon aria-hidden />
    </span>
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

/** Above this count, insight detail alerts start collapsed to preserve ladder space. */
const TRIAGE_INSIGHTS_GROUP_THRESHOLD = 1;

function insightDetailAlerts(
  conditions: DemoCondition[],
  onOpen: (condition: DemoCondition) => void
) {
  return conditions.map((condition) => (
    <Alert
      key={condition.id}
      isInline
      variant={condition.severity === "danger" ? "danger" : "warning"}
      title={condition.title}
      className="ocs-topo-explorer__triage-item"
      actionLinks={
        <AlertActionLink onClick={() => onOpen(condition)}>
          Inspect {condition.object}
        </AlertActionLink>
      }
    >
      {condition.detail}
    </Alert>
  ));
}

function ClusterTriageStrip({
  conditions,
  onOpen,
  onViewAll,
}: {
  conditions: DemoCondition[];
  onOpen: (condition: DemoCondition) => void;
  onViewAll: () => void;
}) {
  const groupDetails = conditions.length > TRIAGE_INSIGHTS_GROUP_THRESHOLD;
  const [detailsExpanded, setDetailsExpanded] = useState(() => !groupDetails);

  useEffect(() => {
    const grouped = conditions.length > TRIAGE_INSIGHTS_GROUP_THRESHOLD;
    setDetailsExpanded(!grouped);
  }, [conditions.length]);

  if (conditions.length === 0) return null;

  const showDetails = !groupDetails || detailsExpanded;
  const summaryVariant = primaryCondition(conditions).severity === "danger" ? "danger" : "warning";

  return (
    <div className="ocs-topo-explorer__triage">
      <Alert
        variant={summaryVariant}
        isInline
        title={`${conditions.length} insight${conditions.length === 1 ? "" : "s"} need attention`}
        actionLinks={
          <>
            <AlertActionLink onClick={onViewAll}>View insights</AlertActionLink>
            {groupDetails ? (
              <AlertActionLink onClick={() => setDetailsExpanded((open) => !open)}>
                <span className="ocs-topo-explorer__triage-toggle">
                  {detailsExpanded ? (
                    <AngleDownIcon aria-hidden className="ocs-topo-explorer__triage-toggle-icon" />
                  ) : (
                    <AngleRightIcon aria-hidden className="ocs-topo-explorer__triage-toggle-icon" />
                  )}
                  {detailsExpanded ? "Hide insights" : `Show insights (${conditions.length})`}
                </span>
              </AlertActionLink>
            ) : null}
          </>
        }
        className="ocs-topo-explorer__triage-head"
      >
        <p className="ocs-topo-explorer__triage-lead">
          Topology opens on problems first. Healthy paths stay in the ladder when you clear the health filter.
        </p>
        {showDetails ? (
          <div className="ocs-topo-explorer__triage-detail-list">
            {insightDetailAlerts(conditions, onOpen)}
          </div>
        ) : null}
      </Alert>
    </div>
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

function tierSectionKey(networkId: string, tier: Cnv1TierId) {
  return `tier:${networkId}:${tier}`;
}

function tierObjectCount(cell: { chip: Cnv1Card | null; cards: Cnv1Card[] }): number {
  if (cell.chip) return CNV1_SCALE_NODE_COUNT + cell.cards.length;
  return cell.cards.length;
}

function cardHealthStatus(card: Cnv1Card): ObjectHealthStatus {
  return objectHealthFromCondition(primaryCondition(conditionsForCard(card))).status;
}

function chipHealthMatches(
  network: Cnv1Network,
  chipTemplate: Cnv1Card,
  nodeName: string | null,
  healthFilter: TopologyHealthFilter
): boolean {
  if (healthFilter === "all") return true;
  const nodes = nodeName ? CNV1_NODES.filter((node) => node.name === nodeName) : CNV1_NODES;
  return nodes.some((node) =>
    healthMatchesFilter(
      objectHealthFromCondition(conditionForChip(network.id, chipTemplate.role, node.name)).status,
      healthFilter
    )
  );
}

function cardMatches(
  card: Cnv1Card,
  search: TopologySearchCriteria,
  resourceFilter: TopologyResourceFilter,
  healthFilter: TopologyHealthFilter,
  network: Cnv1Network,
  resolveNetwork: (id: string) => Cnv1Network | undefined
): boolean {
  if (!cardMatchesResourceFilter(card, network, resourceFilter)) return false;
  if (!healthMatchesFilter(cardHealthStatus(card), healthFilter)) return false;
  return cardMatchesTopologySearch(card, network, search, resolveNetwork);
}

export default function TopologyExplorer({
  guard,
  onEditNetwork,
  sessionOverlayNetworks = [],
  snapshotNetworkPatches = {},
}: {
  /** Run an action now, or after the open editor is closed. */
  guard?: (action: () => void) => void;
  onEditNetwork?: (session: TopologyEditorSession) => void;
  /** UDN/CUDN created this session; ladder column uses illustrative OVN cards from topologyDynamicNetwork. */
  sessionOverlayNetworks?: UdnRecord[];
  /** Edits to snapshot ladder networks (stable cnv-1 ids, updated labels and metadata). */
  snapshotNetworkPatches?: Record<string, UdnRecord>;
}) {
  const navigate = useNavigate();
  const run = (action: () => void) => {
    if (guard) guard(action);
    else action();
  };
  const nmstateBlocked = useNmStateDependencyBlocked();
  const [selection, setSelection] = useState<ExplorerSelection>({ type: "cluster" });
  const [collapseRepeats, setCollapseRepeats] = useState(initialCollapseRepeats);
  const [expandedAggregates, setExpandedAggregates] = useState<Set<string>>(initialExpandedAggregates);
  const [fullyExpandedAggregates, setFullyExpandedAggregates] = useState<Set<string>>(initialFullyExpandedAggregates);
  const [collapsedTierSections, setCollapsedTierSections] = useState<Set<string>>(initialCollapsedTierSections);
  const [nodeTab, setNodeTab] = useState("physical");
  const [drawer, setDrawer] = useState<ExplorerDrawer | null>(null);
  const [drawerTab, setDrawerTab] = useState("overview");
  const [detailPanelSize, setDetailPanelSize] = useState(() =>
    readStoredDrawerWidth(TOPO_EXPLORER_DRAWER_WIDTH_KEY, "420px"),
  );
  const [searchCriteria, setSearchCriteria] = useState<TopologySearchCriteria>(emptyTopologySearchCriteria);
  const [advancedFilterOpen, setAdvancedFilterOpen] = useState(false);
  const [resourceFilter, setResourceFilter] = useState<TopologyResourceFilter>("all");
  const [filterOpen, setFilterOpen] = useState(false);
  const [networkFilter, setNetworkFilter] = useState("all");
  const [nodeFilter, setNodeFilter] = useState("all");
  const [networkFilterOpen, setNetworkFilterOpen] = useState(false);
  const [nodeFilterOpen, setNodeFilterOpen] = useState(false);
  const [healthFilter, setHealthFilter] = useState<TopologyHealthFilter>(initialTopologyHealthFilter);
  const [healthFilterOpen, setHealthFilterOpen] = useState(false);
  const [networkColumnOrder, setNetworkColumnOrder] = useState<string[]>(initialNetworkColumnOrder);
  const columnDragIdRef = useRef<string | null>(null);
  const columnDragLayerRef = useRef<HTMLElement | null>(null);
  const columnDragSourceRef = useRef<HTMLElement | null>(null);
  const columnDragPointerOffsetRef = useRef({ x: 0, y: 0 });
  const columnDragOverRafRef = useRef<number | null>(null);
  const columnDragOverTargetRef = useRef<string | null>(null);
  const [columnDragPreview, setColumnDragPreview] = useState<{
    draggedId: string;
    overId: string | null;
  } | null>(null);
  const [scopeTab, setScopeTab] = useState(() => {
    if (typeof sessionStorage === "undefined") return "insights";
    const stored = sessionStorage.getItem("ocs-topo-explorer-scope-tab");
    if (!stored) return "insights";
    return stored === "findings" ? "insights" : stored;
  });

  useEffect(() => {
    writeTopologyExplorerLayout({
      version: 1,
      collapseRepeats,
      collapsedTierSections: [...collapsedTierSections],
      expandedAggregates: [...expandedAggregates],
      fullyExpandedAggregates: [...fullyExpandedAggregates],
      networkColumnOrder,
    });
  }, [collapseRepeats, collapsedTierSections, expandedAggregates, fullyExpandedAggregates, networkColumnOrder]);

  useEffect(() => {
    try {
      sessionStorage.setItem("ocs-topo-explorer-scope-tab", scopeTab);
    } catch {
      /* ignore */
    }
  }, [scopeTab]);

  useEffect(() => {
    if (!drawer) return;
    if (drawer.type === "network") {
      document
        .querySelector(`[data-network-column="${CSS.escape(drawer.networkId)}"]`)
        ?.scrollIntoView({ block: "nearest", inline: "center" });
      return;
    }
    if (drawer.type === "condition") return;
    if (drawer.type === "card") {
      const id = drawer.card?.id;
      if (!id) return;
      document.querySelector(`[data-topo-id="${CSS.escape(id)}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest" });
      return;
    }
    if (drawer.type === "physical") {
      const id = drawer.item?.id;
      if (!id) return;
      document.querySelector(`[data-topo-id="${CSS.escape(id)}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }, [drawer]);

  const selectionType = selection.type;
  useEffect(() => {
    if (selectionType === "node") setNodeTab("physical");
    if (selectionType === "network") setScopeTab("logical");
  }, [selectionType]);

  useEffect(() => {
    if (!nmstateBlocked) return;
    setNodeFilter("all");
    setSelection((current) => {
      if (current.type !== "node") return current;
      if (current.nodeName === "nmstate-gate") return current;
      if (CNV1_NODES.some((node) => node.name === current.nodeName)) {
        return { type: "node", nodeName: "nmstate-gate" };
      }
      return current;
    });
  }, [nmstateBlocked]);

  const showNode = selection.type === "node" && !nmstateBlocked;
  const nodeBlocked = selection.type === "node" && nmstateBlocked;
  const selectedNodeName = selection.type === "node" ? selection.nodeName : null;
  const activeNetworkId = selection.type === "network" ? selection.networkId : null;
  const hasScopeFilters =
    resourceFilter !== "all" ||
    networkFilter !== "all" ||
    nodeFilter !== "all" ||
    healthFilter !== "all";
  const hasActiveFilters = hasScopeFilters || topologySearchIsActive(searchCriteria);
  /** Only scope filters disable aggregate collapse; search still refines cards without changing ladder density mode. */
  const searching = hasScopeFilters;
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
  const resolveCards = useMemo(() => {
    const base = mergeCardsResolver(sessionNetworkAssets.cardsByNetworkId);
    return (networkId: string) => appendConnectivityCards(networkId, base(networkId));
  }, [sessionNetworkAssets.cardsByNetworkId]);

  const resolveNetwork = useCallback(
    (id: string): Cnv1Network | undefined => {
      if (isSessionNetworkId(id)) {
        const record = sessionRecordByNetworkId.get(id);
        return record ? udnRecordToExplorerNetwork(record) : undefined;
      }
      const base = networkById(id);
      if (!base) return undefined;
      const patch = snapshotNetworkPatches[id];
      return patch ? applySnapshotNetworkPatch(base, patch) : base;
    },
    [sessionRecordByNetworkId, snapshotNetworkPatches]
  );

  const explorerNodeScope = nodeFilter !== "all" ? nodeFilter : showNode ? selectedNodeName : null;

  const networkFilterOptions = useMemo(() => {
    const matches = catalogNetworks.filter(
      (network) =>
        networkMatchesResourceFilter(network, resourceFilter) &&
        columnHasMatch(
          network,
          explorerNodeScope,
          false,
          expandedAggregates,
          fullyExpandedAggregates,
          searchCriteria,
          resourceFilter,
          healthFilter,
          resolveCards,
          resolveNetwork,
        ),
    );
    if (networkFilter !== "all" && !matches.some((network) => network.id === networkFilter)) {
      const selected = resolveNetwork(networkFilter);
      if (selected) {
        return [selected, ...matches.filter((network) => network.id !== networkFilter)];
      }
    }
    return matches;
  }, [
    catalogNetworks,
    resourceFilter,
    healthFilter,
    explorerNodeScope,
    expandedAggregates,
    fullyExpandedAggregates,
    searchCriteria,
    resolveCards,
    networkFilter,
    resolveNetwork,
  ]);

  const resourceFilterOptions = useMemo(() => {
    const options = TOPOLOGY_RESOURCE_FILTER_OPTIONS.filter((opt) => {
      if (opt.id === "all") return true;
      return catalogNetworks.some((network) => {
        if (networkFilter !== "all" && network.id !== networkFilter) return false;
        if (!networkMatchesResourceFilter(network, opt.id)) return false;
        return columnHasMatch(
          network,
          explorerNodeScope,
          false,
          expandedAggregates,
          fullyExpandedAggregates,
          searchCriteria,
          resourceFilter,
          opt.id,
          resolveCards,
          resolveNetwork,
        );
      });
    });
    if (!options.some((opt) => opt.id === resourceFilter)) {
      const current = TOPOLOGY_RESOURCE_FILTER_OPTIONS.find((opt) => opt.id === resourceFilter);
      if (current) return [current, ...options];
    }
    return options;
  }, [
    catalogNetworks,
    networkFilter,
    healthFilter,
    explorerNodeScope,
    expandedAggregates,
    fullyExpandedAggregates,
    searchCriteria,
    resolveCards,
    resourceFilter,
    resolveNetwork,
  ]);

  const nodeFilterOptions = useMemo(() => {
    const names = CNV1_NODES.filter((node) =>
      catalogNetworks.some((network) => {
        if (networkFilter !== "all" && network.id !== networkFilter) return false;
        if (!networkMatchesResourceFilter(network, resourceFilter)) return false;
        return columnHasMatch(
          network,
          node.name,
          false,
          expandedAggregates,
          fullyExpandedAggregates,
          searchCriteria,
          resourceFilter,
          healthFilter,
          resolveCards,
          resolveNetwork,
        );
      }),
    ).map((node) => node.name);
    if (nodeFilter !== "all" && !names.includes(nodeFilter)) {
      return [nodeFilter, ...names.filter((name) => name !== nodeFilter)];
    }
    return names;
  }, [
    catalogNetworks,
    networkFilter,
    resourceFilter,
    healthFilter,
    expandedAggregates,
    fullyExpandedAggregates,
    searchCriteria,
    resolveCards,
    nodeFilter,
    resolveNetwork,
  ]);

  const healthFilterOptions = useMemo(() => {
    const options = TOPOLOGY_HEALTH_FILTER_OPTIONS.filter((opt) => {
      if (opt.id === "all") return true;
      return catalogNetworks.some((network) => {
        if (networkFilter !== "all" && network.id !== networkFilter) return false;
        if (!networkMatchesResourceFilter(network, resourceFilter)) return false;
        return columnHasMatch(
          network,
          explorerNodeScope,
          false,
          expandedAggregates,
          fullyExpandedAggregates,
          searchCriteria,
          resourceFilter,
          opt.id,
          resolveCards,
          resolveNetwork,
        );
      });
    });
    if (!options.some((opt) => opt.id === healthFilter)) {
      const current = TOPOLOGY_HEALTH_FILTER_OPTIONS.find((opt) => opt.id === healthFilter);
      if (current) return [current, ...options];
    }
    return options;
  }, [
    catalogNetworks,
    networkFilter,
    resourceFilter,
    healthFilter,
    explorerNodeScope,
    expandedAggregates,
    fullyExpandedAggregates,
    searchCriteria,
    resolveCards,
    resolveNetwork,
  ]);

  const clearSearchField = useCallback((fieldId: string) => {
    setSearchCriteria((current) => {
      if (fieldId === "search-text") return { ...current, text: "" };
      if (fieldId === "search-role") return { ...current, role: "" };
      if (fieldId === "search-namespace") return { ...current, namespace: "" };
      if (fieldId === "search-tier") return { ...current, tier: "all" };
      if (fieldId === "search-label") return { ...current, labelSelector: "" };
      if (fieldId === "search-custom-query") return { ...current, customQuery: "" };
      return current;
    });
  }, []);

  const clearExplorerFilters = useCallback(() => {
    setSearchCriteria(emptyTopologySearchCriteria());
    setResourceFilter("all");
    setNetworkFilter("all");
    setNodeFilter("all");
    setHealthFilter("all");
    setAdvancedFilterOpen(false);
  }, []);

  const onResourceFilterSelect = useCallback((value: TopologyResourceFilter) => {
    setResourceFilter(value);
  }, []);

  const onHealthFilterSelect = useCallback((value: TopologyHealthFilter) => {
    setHealthFilter(value);
    writeStoredHealthFilter(value);
  }, []);

  const onNetworkFilterSelect = useCallback((value: string) => {
    setNetworkFilter(value);
  }, []);

  const onNodeFilterSelect = useCallback(
    (value: string) => {
      setNodeFilter(value);
      if (value === "all") return;
      if (selection.type === "node" && selection.nodeName !== value) {
        setSelection({ type: "cluster" });
        setDrawer(null);
      }
    },
    [selection],
  );

  const filterChips = useMemo(() => {
    const chips: { id: string; label: string; onClose: () => void }[] = topologySearchChipLabels(searchCriteria).map(
      (chip) => ({
        ...chip,
        onClose: () => clearSearchField(chip.id),
      }),
    );
    if (resourceFilter !== "all") {
      chips.push({
        id: "resource",
        label: resourceFilterLabel(resourceFilter),
        onClose: () => onResourceFilterSelect("all"),
      });
    }
    if (networkFilter !== "all") {
      chips.push({
        id: "network",
        label: resolveNetwork(networkFilter)?.label ?? networkFilter,
        onClose: () => onNetworkFilterSelect("all"),
      });
    }
    if (nodeFilter !== "all") {
      chips.push({
        id: "node",
        label: `Node: ${nodeFilter}`,
        onClose: () => onNodeFilterSelect("all"),
      });
    }
    if (healthFilter !== "all") {
      chips.push({
        id: "health",
        label: healthFilterLabel(healthFilter),
        onClose: () => onHealthFilterSelect("all"),
      });
    }
    return chips;
  }, [
    searchCriteria,
    resourceFilter,
    networkFilter,
    nodeFilter,
    healthFilter,
    resolveNetwork,
    clearSearchField,
    onResourceFilterSelect,
    onNetworkFilterSelect,
    onNodeFilterSelect,
    onHealthFilterSelect,
  ]);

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
    const nodesBranch: TreeViewDataItem = nmstateBlocked
      ? {
          id: NMSTATE_NODE_GATE_ID,
          name: "Nodes",
          icon: <ServerIcon />,
        }
      : {
          id: "folder-nodes",
          name: "Nodes",
          defaultExpanded: true,
          children: nodeChildren,
        };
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
          nodesBranch,
        ],
      },
    ];
  }, [catalogNetworks, nmstateBlocked]);

  const activeIds = useMemo(() => {
    if (selection.type === "cluster") return ["cluster"];
    if (selection.type === "network") return [`network:${selection.networkId}`];
    if (nmstateBlocked) return [NMSTATE_NODE_GATE_ID];
    return [`node:${selection.nodeName}`];
  }, [nmstateBlocked, selection]);

  const activeItems = useMemo(() => findTreeItems(treeData, activeIds), [treeData, activeIds]);

  /** Ladder shows every network column unless the toolbar network filter scopes it. Tree network selection does not hide other columns. */
  const ladderNetworks = useMemo(
    () =>
      catalogNetworks.filter((network) => {
        if (networkFilter !== "all" && network.id !== networkFilter) return false;
        if (!networkMatchesResourceFilter(network, resourceFilter)) return false;
        return true;
      }),
    [catalogNetworks, networkFilter, resourceFilter],
  );

  useEffect(() => {
    const ids = ladderNetworks.map((network) => network.id);
    setNetworkColumnOrder((current) => mergeNetworkColumnOrder(current, ids));
  }, [ladderNetworks]);

  const orderedLadderNetworks = useMemo(() => {
    const previewOrder =
      columnDragPreview?.overId && columnDragPreview.draggedId ?
        reorderNetworkColumns(networkColumnOrder, columnDragPreview.draggedId, columnDragPreview.overId)
      : networkColumnOrder;
    return sortNetworksByColumnOrder(ladderNetworks, previewOrder);
  }, [ladderNetworks, networkColumnOrder, columnDragPreview]);

  const clearColumnDrag = useCallback(() => {
    columnDragIdRef.current = null;
    columnDragOverTargetRef.current = null;
    if (columnDragOverRafRef.current !== null) {
      cancelAnimationFrame(columnDragOverRafRef.current);
      columnDragOverRafRef.current = null;
    }
    setColumnDragPreview(null);
    columnDragLayerRef.current?.remove();
    columnDragLayerRef.current = null;
    columnDragSourceRef.current?.classList.remove("ocs-topo-explorer__column--drag-source-hidden");
    columnDragSourceRef.current = null;
  }, []);

  const onColumnReorder = useCallback((draggedId: string, targetId: string) => {
    setNetworkColumnOrder((order) => reorderNetworkColumns(order, draggedId, targetId));
  }, []);

  const onColumnDragStart = useCallback((networkId: string) => {
    return (event: React.DragEvent<HTMLButtonElement>) => {
      columnDragIdRef.current = networkId;
      columnDragOverTargetRef.current = null;
      setColumnDragPreview({ draggedId: networkId, overId: null });
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", networkId);

      const column = event.currentTarget.closest("[data-network-column]");
      if (column instanceof HTMLElement) {
        const rect = column.getBoundingClientRect();
        columnDragPointerOffsetRef.current = {
          x: event.clientX - rect.left,
          y: event.clientY - rect.top,
        };

        const placeholder = document.createElement("p");
        placeholder.style.height = "0";
        placeholder.style.width = "1px";
        placeholder.style.overflow = "hidden";
        placeholder.style.opacity = "0";
        placeholder.style.position = "fixed";
        placeholder.style.top = "0";
        placeholder.style.left = "0";
        document.body.appendChild(placeholder);
        event.dataTransfer.setDragImage(placeholder, 0, 0);
        window.setTimeout(() => placeholder.remove(), 0);

        const layer = column.cloneNode(true) as HTMLElement;
        layer.setAttribute("aria-hidden", "true");
        layer.removeAttribute("data-network-column");
        layer.classList.remove("ocs-topo-explorer__column--focused", "ocs-topo-explorer__column--drawer-network");
        layer.classList.add("ocs-topo-explorer__column-drag-layer");
        layer.style.width = `${rect.width}px`;
        layer.style.left = `${rect.left}px`;
        layer.style.top = `${rect.top}px`;
        document.body.appendChild(layer);
        columnDragLayerRef.current = layer;

        column.classList.add("ocs-topo-explorer__column--drag-source-hidden");
        columnDragSourceRef.current = column;
      }

      event.stopPropagation();
    };
  }, []);

  const onColumnDrag = useCallback((event: React.DragEvent<HTMLButtonElement>) => {
    const layer = columnDragLayerRef.current;
    if (!layer) return;
    const { x, y } = columnDragPointerOffsetRef.current;
    layer.style.left = `${event.clientX - x}px`;
    layer.style.top = `${event.clientY - y}px`;
  }, []);

  const onColumnDragOver = useCallback((targetId: string) => {
    return (event: React.DragEvent<HTMLElement>) => {
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      const dragged = columnDragIdRef.current;
      if (!dragged || dragged === targetId) return;
      if (columnDragOverTargetRef.current === targetId) return;
      columnDragOverTargetRef.current = targetId;
      if (columnDragOverRafRef.current !== null) return;
      columnDragOverRafRef.current = requestAnimationFrame(() => {
        columnDragOverRafRef.current = null;
        const overId = columnDragOverTargetRef.current;
        const activeDragged = columnDragIdRef.current;
        if (!activeDragged || !overId || activeDragged === overId) return;
        setColumnDragPreview((current) => {
          if (!current || current.draggedId !== activeDragged) {
            return { draggedId: activeDragged, overId };
          }
          if (current.overId === overId) return current;
          return { draggedId: activeDragged, overId };
        });
      });
    };
  }, []);

  const onColumnDragEnd = useCallback(() => {
    clearColumnDrag();
  }, [clearColumnDrag]);

  const onColumnDrop = useCallback((targetId: string) => {
    return (event: React.DragEvent<HTMLElement>) => {
      event.preventDefault();
      const dragged = columnDragIdRef.current;
      if (!dragged || dragged === targetId) {
        clearColumnDrag();
        return;
      }
      onColumnReorder(dragged, targetId);
      clearColumnDrag();
    };
  }, [clearColumnDrag, onColumnReorder]);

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

  const activateNetwork = useCallback(
    (networkId: string) => {
      run(() => {
        if (selection.type === "network" && selection.networkId === networkId) {
          setSelection({ type: "cluster" });
          setDrawer(null);
          return;
        }
        setSelection({ type: "network", networkId });
        setNetworkFilter("all");
        setScopeTab("logical");
        setDrawer({ type: "network", networkId });
        setDrawerTab("overview");
      });
    },
    [run, selection]
  );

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
      activateNetwork(networkId);
      return;
    }
    if (id.startsWith("node:")) {
      const nodeName = id.slice("node:".length);
      if (nmstateBlocked) {
        apply({ type: "node", nodeName: "nmstate-gate" }, "physical");
        return;
      }
      apply({ type: "node", nodeName }, "physical");
    }
  };

  const toggleAggregate = (key: string) => {
    if (nmstateBlocked) return;
    setExpandedAggregates((current) => {
      const next = new Set(current);
      if (next.has(key)) {
        next.delete(key);
        setFullyExpandedAggregates((full) => {
          const trimmed = new Set(full);
          trimmed.delete(key);
          return trimmed;
        });
      } else next.add(key);
      return next;
    });
  };

  const expandAllAggregateNodes = (key: string) => {
    setExpandedAggregates((current) => new Set(current).add(key));
    setFullyExpandedAggregates((current) => new Set(current).add(key));
  };

  const toggleTierSection = (key: string) => {
    setCollapsedTierSections((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const openCard = (card: Cnv1Card) => {
    run(() => {
      setSelection({ type: "network", networkId: card.networkId });
      setNetworkFilter("all");
      setScopeTab("logical");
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

  const heading =
    selection.type === "node"
      ? `Node ${selection.nodeName}`
      : selection.type === "network"
        ? (resolveNetwork(selection.networkId)?.label ?? "Network")
        : "Cluster logical topology";

  const advancedFilterActive =
    searchCriteria.role !== "" ||
    searchCriteria.namespace.trim() !== "" ||
    searchCriteria.tier !== "all" ||
    searchCriteria.labelSelector.trim() !== "" ||
    searchCriteria.customQuery.trim() !== "";

  const advancedFilteringPanel = (
    <div className="ocs-topo-explorer__advanced-filter-fields" role="group" aria-label="Advanced filtering">
      <div className="ocs-topo-explorer__advanced-filter-field ocs-topo-explorer__advanced-filter-field--role">
        <label className="ocs-topo-explorer__advanced-filter-field-label" htmlFor="topo-adv-role">
          Object role
        </label>
        <FormSelect
          id="topo-adv-role"
          aria-label="Object role"
          value={searchCriteria.role}
          onChange={(_event, value) => setSearchCriteria((current) => ({ ...current, role: value }))}
        >
          <FormSelectOption value="" label="Any role" />
          {TOPOLOGY_OBJECT_ROLE_OPTIONS.map((role) => (
            <FormSelectOption key={role} value={role} label={role} />
          ))}
        </FormSelect>
      </div>
      <div className="ocs-topo-explorer__advanced-filter-field ocs-topo-explorer__advanced-filter-field--namespace">
        <label className="ocs-topo-explorer__advanced-filter-field-label" htmlFor="topo-adv-namespace">
          Namespace
        </label>
        <TextInput
          id="topo-adv-namespace"
          aria-label="Namespace"
          value={searchCriteria.namespace}
          onChange={(_event, value) => setSearchCriteria((current) => ({ ...current, namespace: value }))}
          placeholder="Exact namespace"
        />
      </div>
      <div className="ocs-topo-explorer__advanced-filter-field ocs-topo-explorer__advanced-filter-field--tier">
        <label className="ocs-topo-explorer__advanced-filter-field-label" htmlFor="topo-adv-tier">
          Ladder section
        </label>
        <FormSelect
          id="topo-adv-tier"
          aria-label="Ladder section"
          value={searchCriteria.tier}
          onChange={(_event, value) =>
            setSearchCriteria((current) => ({
              ...current,
              tier: value === "all" ? "all" : (value as Cnv1TierId),
            }))
          }
        >
          <FormSelectOption value="all" label="All sections" />
          {CNV1_TIERS.map((tier) => (
            <FormSelectOption key={tier.id} value={tier.id} label={tier.label} />
          ))}
        </FormSelect>
      </div>
      <div className="ocs-topo-explorer__advanced-filter-field ocs-topo-explorer__advanced-filter-field--label">
        <label className="ocs-topo-explorer__advanced-filter-field-label" htmlFor="topo-adv-label">
          Label
        </label>
        <TextInput
          id="topo-adv-label"
          aria-label="Kubernetes label"
          value={searchCriteria.labelSelector}
          onChange={(_event, value) => setSearchCriteria((current) => ({ ...current, labelSelector: value }))}
          placeholder="key=value"
        />
      </div>
      <div className="ocs-topo-explorer__advanced-filter-field ocs-topo-explorer__advanced-filter-field--query">
        <label className="ocs-topo-explorer__advanced-filter-field-label" htmlFor="topo-adv-query">
          Custom query
        </label>
        <TextInput
          id="topo-adv-query"
          aria-label="Custom query"
          value={searchCriteria.customQuery}
          onChange={(_event, value) => setSearchCriteria((current) => ({ ...current, customQuery: value }))}
          placeholder="kind:NetworkPolicy namespace:demo-mirror"
        />
      </div>
    </div>
  );

  const columns = (
    <NetworkColumns
      networks={orderedLadderNetworks}
      focusedNetworkId={activeNetworkId}
      nodeName={scopedNodeName}
      collapseActive={collapseActive}
      expandedAggregates={expandedAggregates}
      fullyExpandedAggregates={fullyExpandedAggregates}
      collapsedTierSections={collapsedTierSections}
      onToggleAggregate={toggleAggregate}
      onExpandAllAggregate={expandAllAggregateNodes}
      onToggleTierSection={toggleTierSection}
      onOpenCard={openCard}
      onEditNetwork={onEditNetwork ? (session) => run(() => onEditNetwork(session)) : undefined}
      onActivateNetwork={(networkId) => activateNetwork(networkId)}
      search={searchCriteria}
      resolveNetwork={resolveNetwork}
      resourceFilter={resourceFilter}
      healthFilter={healthFilter}
      selectedCardId={
        drawer?.type === "card" && drawer.card?.id
          ? drawer.card.id
          : drawer?.type === "network"
            ? `network-focus:${drawer.networkId}`
            : null
      }
      resolveCards={resolveCards}
      onColumnDragStart={onColumnDragStart}
      onColumnDrag={onColumnDrag}
      onColumnDragOver={onColumnDragOver}
      onColumnDragEnd={onColumnDragEnd}
      onColumnDrop={onColumnDrop}
      columnDragPreview={columnDragPreview}
    />
  );

  return (
    <ConditionActionsContext.Provider
      value={{
        viewPorts: viewConditionPorts,
        reviewPath: (condition) => conditionReviewPath(condition, resolveNetwork),
        reviewLabel: (condition) => conditionReviewLabel(condition, resolveNetwork),
      }}
    >
    <div className="ocs-topo-explorer">
      <aside className="ocs-topo-explorer__tree" aria-label="Cluster, networks, and nodes">
        <TreeView hasGuides hasSelectableNodes data={treeData} activeItems={activeItems} onSelect={onTreeSelect} />
      </aside>
      <div className="ocs-topo-explorer__main">
        <div className="ocs-topo-explorer__toolbar">
          <h2 className="ocs-topo-explorer__heading">{heading}</h2>
          <Toolbar className="ocs-topo-explorer__toolbar-bar">
            <ToolbarContent className="ocs-topo-explorer__toolbar-row">
              <ToolbarItem className="ocs-topo-explorer__toolbar-search">
                <SearchInput
                  placeholder="Find by name, IP, or node"
                  value={searchCriteria.text}
                  onChange={(_event, value) => setSearchCriteria((current) => ({ ...current, text: value }))}
                  onClear={() => setSearchCriteria((current) => ({ ...current, text: "" }))}
                  aria-label="Find a network object"
                />
              </ToolbarItem>
              <ToolbarItem className="ocs-topo-explorer__toolbar-filter">
                <Select
                  isOpen={networkFilterOpen}
                  selected={networkFilter}
                  onSelect={(_event, value) => {
                    if (typeof value === "string") onNetworkFilterSelect(value);
                    setNetworkFilterOpen(false);
                  }}
                  onOpenChange={setNetworkFilterOpen}
                  toggle={(toggleRef) => (
                    <MenuToggle
                      ref={toggleRef}
                      className="ocs-topo-explorer__filter-toggle"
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
                    {networkFilterOptions.map((network) => (
                      <SelectOption key={network.id} value={network.id}>
                        {network.label}
                      </SelectOption>
                    ))}
                  </SelectList>
                </Select>
              </ToolbarItem>
              {!nmstateBlocked ? (
                <ToolbarItem className="ocs-topo-explorer__toolbar-filter">
                  <Select
                    isOpen={nodeFilterOpen}
                    selected={nodeFilter}
                    onSelect={(_event, value) => {
                      if (typeof value === "string") onNodeFilterSelect(value);
                      setNodeFilterOpen(false);
                    }}
                    onOpenChange={setNodeFilterOpen}
                    toggle={(toggleRef) => (
                      <MenuToggle
                        ref={toggleRef}
                        className="ocs-topo-explorer__filter-toggle"
                        onClick={() => setNodeFilterOpen((open) => !open)}
                        isExpanded={nodeFilterOpen}
                      >
                        {nodeFilter === "all" ? "All nodes" : nodeFilter}
                      </MenuToggle>
                    )}
                  >
                    <SelectList>
                      <SelectOption value="all">All nodes</SelectOption>
                      {nodeFilterOptions.map((nodeName) => (
                        <SelectOption key={nodeName} value={nodeName}>
                          {nodeName}
                        </SelectOption>
                      ))}
                    </SelectList>
                  </Select>
                </ToolbarItem>
              ) : null}
              <ToolbarItem className="ocs-topo-explorer__toolbar-filter">
                <Select
                  isOpen={filterOpen}
                  selected={resourceFilter}
                  onSelect={(_event, value) => {
                    if (isTopologyResourceFilter(value)) {
                      onResourceFilterSelect(value);
                    }
                    setFilterOpen(false);
                  }}
                  onOpenChange={setFilterOpen}
                  toggle={(toggleRef) => (
                    <MenuToggle
                      ref={toggleRef}
                      className="ocs-topo-explorer__filter-toggle"
                      onClick={() => setFilterOpen((open) => !open)}
                      isExpanded={filterOpen}
                    >
                      {resourceFilterLabel(resourceFilter)}
                    </MenuToggle>
                  )}
                >
                  <SelectList>
                    {resourceFilterOptions.map(({ id, label }) => (
                      <SelectOption key={id} value={id}>
                        {label}
                      </SelectOption>
                    ))}
                  </SelectList>
                </Select>
              </ToolbarItem>
              <ToolbarItem className="ocs-topo-explorer__toolbar-filter">
                <Select
                  isOpen={healthFilterOpen}
                  selected={healthFilter}
                  onSelect={(_event, value) => {
                    if (isTopologyHealthFilter(value)) {
                      onHealthFilterSelect(value);
                    }
                    setHealthFilterOpen(false);
                  }}
                  onOpenChange={setHealthFilterOpen}
                  toggle={(toggleRef) => (
                    <MenuToggle
                      ref={toggleRef}
                      className="ocs-topo-explorer__filter-toggle"
                      onClick={() => setHealthFilterOpen((open) => !open)}
                      isExpanded={healthFilterOpen}
                    >
                      {healthFilterLabel(healthFilter)}
                    </MenuToggle>
                  )}
                >
                  <SelectList>
                    {healthFilterOptions.map(({ id, label }) => (
                      <SelectOption key={id} value={id}>
                        {label}
                      </SelectOption>
                    ))}
                  </SelectList>
                </Select>
              </ToolbarItem>
              <ToolbarItem className="ocs-topo-explorer__toolbar-advanced-filter">
                <Tooltip content="Advanced filtering">
                  <Button
                    variant="plain"
                    className={`ocs-topo-explorer__advanced-filter-trigger${
                      advancedFilterActive ? " ocs-topo-explorer__advanced-filter-trigger--active" : ""
                    }${advancedFilterOpen ? " ocs-topo-explorer__advanced-filter-trigger--open" : ""}`}
                    aria-label="Advanced filtering"
                    aria-expanded={advancedFilterOpen}
                    aria-controls="ocs-topo-explorer-advanced-filter-panel"
                    icon={<FilterIcon aria-hidden />}
                    onClick={() => setAdvancedFilterOpen((open) => !open)}
                  />
                </Tooltip>
              </ToolbarItem>
              {selection.type === "node" ? null : (
                <ToolbarItem className="ocs-topo-explorer__toolbar-switch" align={{ default: "alignEnd" }}>
                  <Switch
                    id="cnv1-collapse-repeats"
                    label="Collapse repeated node objects"
                    isChecked={collapseRepeats}
                    onChange={(_event, checked) => setCollapseRepeats(checked)}
                  />
                </ToolbarItem>
              )}
            </ToolbarContent>
            {advancedFilterOpen ? (
              <ToolbarContent className="ocs-topo-explorer__toolbar-row ocs-topo-explorer__toolbar-row--advanced-filter">
                <ToolbarItem
                  className="ocs-topo-explorer__advanced-filter-panel"
                  id="ocs-topo-explorer-advanced-filter-panel"
                >
                  {advancedFilteringPanel}
                </ToolbarItem>
              </ToolbarContent>
            ) : null}
            {filterChips.length > 0 ? (
              <ToolbarContent className="ocs-topo-explorer__toolbar-row ocs-topo-explorer__toolbar-row--chips">
                <ToolbarItem>
                  <LabelGroup categoryName="Applied">
                    {filterChips.map((chip) => (
                      <Label key={chip.id} color="blue" onClose={chip.onClose}>
                        {chip.label}
                      </Label>
                    ))}
                  </LabelGroup>
                </ToolbarItem>
                <ToolbarItem>
                  <Button variant="link" onClick={clearExplorerFilters}>
                    Clear filters
                  </Button>
                </ToolbarItem>
              </ToolbarContent>
            ) : null}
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
                      nmstateBlocked={nmstateBlocked}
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
                      onOpenList={(record) => navigate(udnDetailPath(record))}
                      onOpenCondition={openCondition}
                    />
                  </DrawerPanelContent>
                ) : undefined
              }
            >
              <DrawerContentBody>
                {nodeBlocked ? (
                  <div className="ocs-topo-explorer__node-body">
                    <NmStateOperatorBlockedState surfaceName="Node networking" compact />
                  </div>
                ) : showNode && selectedNodeName ? (
                  <NodeView
                    nodeName={selectedNodeName}
                    nodeTab={nodeTab}
                    onTabChange={setNodeTab}
                    onOpenPhysical={openPhysical}
                    onOpenCondition={openCondition}
                    selectedPhysicalId={drawer?.type === "physical" ? drawer.item.id : null}
                    query={searchCriteria.text.trim()}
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
                      {selection.type === "cluster" ? (
                        <ClusterTriageStrip
                          conditions={DEMO_CONDITIONS}
                          onOpen={openCondition}
                          onViewAll={() => setScopeTab("insights")}
                        />
                      ) : null}
                      {columns}
                    </Tab>
                    {selection.type === "cluster" ? (
                      <Tab eventKey="networks" title={<TabTitleText>Networks</TabTitleText>}>
                        <NetworkCatalog
                          networks={catalogNetworks.filter((network) =>
                            networkMatchesHealthFilter(network.id, healthFilter)
                          )}
                          sessionOverlayIds={sessionOverlayIds}
                          query={searchCriteria.text.trim()}
                          healthFilter={healthFilter}
                          onEditNetwork={onEditNetwork ? (session) => run(() => onEditNetwork(session)) : undefined}
                          onOpen={(networkId) => activateNetwork(networkId)}
                        />
                      </Tab>
                    ) : null}
                    {selection.type === "cluster" ? (
                      <Tab eventKey="insights" title={insightsTitle(DEMO_CONDITIONS)}>
                        <InsightsPanel conditions={DEMO_CONDITIONS} rules={DEMO_INSIGHT_RULES} onOpen={openCondition} />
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
                          onOpenCondition={openCondition}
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
          <InsightsPanel conditions={nodeConditions} rules={DEMO_INSIGHT_RULES} onOpen={onOpenCondition} />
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
  fullyExpandedAggregates,
  collapsedTierSections,
  onToggleAggregate,
  onExpandAllAggregate,
  onToggleTierSection,
  onOpenCard,
  onEditNetwork,
  onActivateNetwork,
  search,
  resourceFilter,
  healthFilter,
  selectedCardId,
  resolveCards,
  resolveNetwork,
  onColumnDragStart,
  onColumnDrag,
  onColumnDragOver,
  onColumnDragEnd,
  onColumnDrop,
  columnDragPreview,
}: {
  networks: Cnv1Network[];
  focusedNetworkId: string | null;
  nodeName: string | null;
  collapseActive: boolean;
  expandedAggregates: Set<string>;
  fullyExpandedAggregates: Set<string>;
  collapsedTierSections: Set<string>;
  onToggleAggregate: (key: string) => void;
  onExpandAllAggregate: (key: string) => void;
  onToggleTierSection: (key: string) => void;
  onOpenCard: (card: Cnv1Card) => void;
  onEditNetwork?: (session: TopologyEditorSession) => void;
  onActivateNetwork: (networkId: string) => void;
  search: TopologySearchCriteria;
  resourceFilter: TopologyResourceFilter;
  healthFilter: TopologyHealthFilter;
  selectedCardId: string | null;
  resolveCards: CardsForNetwork;
  resolveNetwork: (id: string) => Cnv1Network | undefined;
  onColumnDragStart: (networkId: string) => (event: React.DragEvent<HTMLButtonElement>) => void;
  onColumnDrag: (event: React.DragEvent<HTMLButtonElement>) => void;
  onColumnDragOver: (targetId: string) => (event: React.DragEvent<HTMLElement>) => void;
  onColumnDragEnd: () => void;
  onColumnDrop: (targetId: string) => (event: React.DragEvent<HTMLElement>) => void;
  columnDragPreview: { draggedId: string; overId: string | null } | null;
}) {
  const columnsContainerRef = useRef<HTMLDivElement>(null);
  const columnRectsRef = useRef<Map<string, DOMRect>>(new Map());

  useLayoutEffect(() => {
    const container = columnsContainerRef.current;
    if (!container) return;
    const columnElements = [...container.querySelectorAll<HTMLElement>("[data-network-column]")];
    const nextRects = new Map<string, DOMRect>();
    columnElements.forEach((element) => {
      const id = element.getAttribute("data-network-column");
      if (!id) return;
      const nextRect = element.getBoundingClientRect();
      nextRects.set(id, nextRect);
      const prevRect = columnRectsRef.current.get(id);
      if (!columnDragPreview || !prevRect || id === columnDragPreview.draggedId) return;
      const deltaX = prevRect.left - nextRect.left;
      if (Math.abs(deltaX) < 2) return;
      element.style.transform = `translateX(${deltaX}px)`;
      element.style.transition = "none";
      requestAnimationFrame(() => {
        element.style.transition = "transform 360ms cubic-bezier(0.22, 1, 0.36, 1)";
        element.style.transform = "";
      });
    });
    columnRectsRef.current = nextRects;
  }, [networks, columnDragPreview]);

  const anyVisible = networks.some((network) =>
    columnHasMatch(
      network,
      nodeName,
      collapseActive,
      expandedAggregates,
      fullyExpandedAggregates,
      search,
      resourceFilter,
      healthFilter,
      resolveCards,
      resolveNetwork,
    ),
  );
  if (!anyVisible) {
    return <p className="ocs-topo-explorer__empty">No objects match.</p>;
  }
  return (
    <div
      ref={columnsContainerRef}
      className={`ocs-topo-explorer__columns${
        columnDragPreview ? " ocs-topo-explorer__columns--drag-active" : ""
      }`}
      aria-label="Logical topology"
    >
      {networks.map((network) => (
        <NetworkColumn
          key={network.id}
          network={network}
          focused={focusedNetworkId === network.id}
          nodeName={nodeName}
          collapseActive={collapseActive}
          expandedAggregates={expandedAggregates}
          fullyExpandedAggregates={fullyExpandedAggregates}
          collapsedTierSections={collapsedTierSections}
          onToggleAggregate={onToggleAggregate}
          onExpandAllAggregate={onExpandAllAggregate}
          onToggleTierSection={onToggleTierSection}
          onOpenCard={onOpenCard}
          onEditNetwork={onEditNetwork}
          onActivateNetwork={onActivateNetwork}
          search={search}
          resourceFilter={resourceFilter}
          healthFilter={healthFilter}
          selectedCardId={selectedCardId}
          resolveCards={resolveCards}
          resolveNetwork={resolveNetwork}
          onColumnDragStart={onColumnDragStart}
          onColumnDrag={onColumnDrag}
          onColumnDragOver={onColumnDragOver}
          onColumnDragEnd={onColumnDragEnd}
          onColumnDrop={onColumnDrop}
          columnDragPreview={columnDragPreview}
        />
      ))}
    </div>
  );
}

function columnHasMatch(
  network: Cnv1Network,
  nodeName: string | null,
  collapseActive: boolean,
  expandedAggregates: Set<string>,
  fullyExpandedAggregates: Set<string>,
  search: TopologySearchCriteria,
  resourceFilter: TopologyResourceFilter,
  healthFilter: TopologyHealthFilter,
  resolveCards: CardsForNetwork,
  resolveNetwork: (id: string) => Cnv1Network | undefined,
): boolean {
  if (!networkMatchesResourceFilter(network, resourceFilter)) return false;
  return CNV1_TIERS.some((tier) =>
    cardsInCell(
      network,
      tier.id,
      nodeName,
      collapseActive,
      expandedAggregates,
      fullyExpandedAggregates,
      search,
      resourceFilter,
      healthFilter,
      resolveCards,
      resolveNetwork,
    ).visible,
  );
}

function cardsInCell(
  network: Cnv1Network,
  tierId: Cnv1TierId,
  nodeName: string | null,
  collapseActive: boolean,
  expandedAggregates: Set<string>,
  fullyExpandedAggregates: Set<string>,
  search: TopologySearchCriteria,
  resourceFilter: TopologyResourceFilter,
  healthFilter: TopologyHealthFilter,
  resolveCards: CardsForNetwork,
  resolveNetwork: (id: string) => Cnv1Network | undefined,
): {
  chip: Cnv1Card | null;
  cards: Cnv1Card[];
  visible: boolean;
  partialAggregateKey: string | null;
  hiddenNodeCount: number;
} {
  const templates = resolveCards(network.id).filter((card) => card.tier === tierId);
  const shared = templates
    .filter((card) => !card.perNode)
    .filter((card) => cardMatches(card, search, resourceFilter, healthFilter, network, resolveNetwork));
  const perNode = templates.filter((card) => card.perNode);
  const key = aggregateKey(network.id, tierId);
  const expanded = !collapseActive || expandedAggregates.has(key) || Boolean(nodeName);
  if (!expanded && perNode.length > 0) {
    const chipSource = cardForNode(perNode[0], nodeName ?? CNV1_NODES[0].name);
    const chipTextMatches = cardMatches(
      { ...chipSource, nodeName: undefined, label: chipSource.role },
      search,
      resourceFilter,
      "all",
      network,
      resolveNetwork,
    );
    const chipHealthOk = chipHealthMatches(network, perNode[0], nodeName, healthFilter);
    const chipMatches = chipTextMatches && chipHealthOk;
    return {
      chip: chipMatches ? perNode[0] : null,
      cards: shared,
      visible: chipMatches || shared.length > 0,
      partialAggregateKey: null,
      hiddenNodeCount: 0,
    };
  }
  const nodes = nodeName ? CNV1_NODES.filter((node) => node.name === nodeName) : CNV1_NODES;
  const partial =
    collapseActive && expanded && !fullyExpandedAggregates.has(key) && !nodeName && nodes.length > CNV1_AGGREGATE_PREVIEW_NODES;
  const previewNodes = partial ? nodes.slice(0, CNV1_AGGREGATE_PREVIEW_NODES) : nodes;
  const hiddenNodeCount = partial ? nodes.length - CNV1_AGGREGATE_PREVIEW_NODES : 0;
  const expandedCards = perNode
    .flatMap((card) => previewNodes.map((node) => cardForNode(card, node.name)))
    .filter((card) => cardMatches(card, search, resourceFilter, healthFilter, network, resolveNetwork));
  return {
    chip: null,
    cards: [...expandedCards, ...shared],
    visible: expandedCards.length > 0 || shared.length > 0,
    partialAggregateKey: hiddenNodeCount > 0 ? key : null,
    hiddenNodeCount,
  };
}

function NetworkColumn({
  network,
  focused,
  nodeName,
  collapseActive,
  expandedAggregates,
  fullyExpandedAggregates,
  collapsedTierSections,
  onToggleAggregate,
  onExpandAllAggregate,
  onToggleTierSection,
  onOpenCard,
  onEditNetwork,
  onActivateNetwork,
  search,
  resourceFilter,
  healthFilter,
  selectedCardId,
  resolveCards,
  resolveNetwork,
  onColumnDragStart,
  onColumnDrag,
  onColumnDragOver,
  onColumnDragEnd,
  onColumnDrop,
  columnDragPreview,
}: {
  network: Cnv1Network;
  focused?: boolean;
  nodeName: string | null;
  collapseActive: boolean;
  expandedAggregates: Set<string>;
  fullyExpandedAggregates: Set<string>;
  collapsedTierSections: Set<string>;
  onToggleAggregate: (key: string) => void;
  onExpandAllAggregate: (key: string) => void;
  onToggleTierSection: (key: string) => void;
  onOpenCard: (card: Cnv1Card) => void;
  onEditNetwork?: (session: TopologyEditorSession) => void;
  onActivateNetwork: (networkId: string) => void;
  search: TopologySearchCriteria;
  resourceFilter: TopologyResourceFilter;
  healthFilter: TopologyHealthFilter;
  selectedCardId: string | null;
  resolveCards: CardsForNetwork;
  resolveNetwork: (id: string) => Cnv1Network | undefined;
  onColumnDragStart: (networkId: string) => (event: React.DragEvent<HTMLButtonElement>) => void;
  onColumnDrag: (event: React.DragEvent<HTMLButtonElement>) => void;
  onColumnDragOver: (targetId: string) => (event: React.DragEvent<HTMLElement>) => void;
  onColumnDragEnd: () => void;
  onColumnDrop: (targetId: string) => (event: React.DragEvent<HTMLElement>) => void;
  columnDragPreview: { draggedId: string; overId: string | null } | null;
}) {
  const isDropTarget =
    columnDragPreview?.overId === network.id && columnDragPreview.draggedId !== network.id;
  const session = editorFromNetwork(network);
  const networkCondition = primaryCondition(conditionsForNetwork(network.id));
  const cells = CNV1_TIERS.map((tier) => ({
    tier,
    cell: cardsInCell(
      network,
      tier.id,
      nodeName,
      collapseActive,
      expandedAggregates,
      fullyExpandedAggregates,
      search,
      resourceFilter,
      healthFilter,
      resolveCards,
      resolveNetwork,
    ),
  })).filter((entry) => entry.cell.visible);
  if (cells.length === 0) return null;
  return (
    <section
      data-network-column={network.id}
      className={`ocs-topo-explorer__column ${networkColumnModifierClass(network.kind)}${focused ? " ocs-topo-explorer__column--focused" : ""}${
        selectedCardId === `network-focus:${network.id}` ? " ocs-topo-explorer__column--drawer-network" : ""
      }${isDropTarget ? " ocs-topo-explorer__column--drop-target" : ""}`}
      onDragOver={onColumnDragOver(network.id)}
      onDrop={onColumnDrop(network.id)}
    >
      <header
        className={`ocs-topo-explorer__column-head${focused ? " ocs-topo-explorer__column-head--focused" : ""}`}
        onClick={(event) => {
          if ((event.target as HTMLElement).closest("button, a")) return;
          onActivateNetwork(network.id);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onActivateNetwork(network.id);
          }
        }}
        tabIndex={0}
        role="button"
        aria-pressed={focused}
        aria-label={`${network.label}, ${network.kind === "default" ? network.topology : `${network.kind} · ${network.topology}`}`}
      >
        <span className="ocs-topo-explorer__column-title">
          <Button
            variant="plain"
            className="ocs-topo-explorer__column-grip"
            aria-label={`Reorder ${network.label} column`}
            icon={<GripVerticalIcon aria-hidden />}
            draggable
            onDragStart={onColumnDragStart(network.id)}
            onDrag={onColumnDrag}
            onDragEnd={onColumnDragEnd}
            onClick={(event) => event.stopPropagation()}
          />
          <span className="ocs-topo-explorer__column-title-main">
            <span className="ocs-topo-explorer__tree-label ocs-topo-explorer__column-name-row">
              <span className="ocs-topo-explorer__column-name">{network.label}</span>
              {networkCondition ? (
                <ConditionTip condition={networkCondition}>
                  <Label isCompact color={conditionStatusLabelColor(networkCondition.severity)}>
                    {networkCondition.statusLabel}
                  </Label>
                </ConditionTip>
              ) : null}
            </span>
          </span>
          {onEditNetwork && session ? (
            <span className="ocs-topo-explorer__column-edit">
              <EditPencil label={`Edit ${network.label}`} onEdit={() => onEditNetwork(session)} />
            </span>
          ) : null}
        </span>
        <Label isCompact color={networkKindLabelColor(network.kind)}>
          {network.kind === "default" ? network.topology : `${network.kind} · ${network.topology}`}
        </Label>
        {network.namespace ? <span className="ocs-topo-explorer__ns">{network.namespace}</span> : null}
      </header>
      {cells.map(({ tier, cell }) => {
        const sectionKey = tierSectionKey(network.id, tier.id);
        const tierCollapsed = collapsedTierSections.has(sectionKey);
        const objectCount = tierObjectCount(cell);
        return (
          <div key={tier.id} className="ocs-topo-explorer__column-tier">
            <div className="ocs-topo-explorer__tier-head">
              <button
                type="button"
                className="ocs-topo-explorer__tier-toggle"
                aria-expanded={!tierCollapsed}
                aria-controls={`${sectionKey}-body`}
                id={`${sectionKey}-head`}
                onClick={() => onToggleTierSection(sectionKey)}
              >
                {tierCollapsed ? (
                  <AngleRightIcon aria-hidden className="ocs-topo-explorer__tier-chevron" />
                ) : (
                  <AngleDownIcon aria-hidden className="ocs-topo-explorer__tier-chevron" />
                )}
                <span className="ocs-topo-explorer__tier-title">{tier.label}</span>
                {tierCollapsed ? (
                  <span className="ocs-topo-explorer__tier-summary">
                    {objectCount} object{objectCount === 1 ? "" : "s"}
                  </span>
                ) : null}
              </button>
            </div>
            {!tierCollapsed ? (
              <div className="ocs-topo-explorer__tier-body" id={`${sectionKey}-body`} aria-labelledby={`${sectionKey}-head`}>
                {cell.chip ? (
                  <AggregateChip
                    count={CNV1_SCALE_NODE_COUNT}
                    role={cell.chip.role}
                    flagged={conditionForChip(network.id, cell.chip.role, nodeName)}
                    onOpen={() => onOpenCard(cell.chip!)}
                    onToggle={() => onToggleAggregate(aggregateKey(network.id, tier.id))}
                  />
                ) : (
                  cell.cards.map((card) => (
                    <CardButton
                      key={card.id}
                      card={card}
                      selected={card.id === selectedCardId}
                      onOpen={onOpenCard}
                    />
                  ))
                )}
                {cell.partialAggregateKey && cell.hiddenNodeCount > 0 ? (
                  <button
                    type="button"
                    className="ocs-topo-explorer__collapse"
                    onClick={() => onExpandAllAggregate(cell.partialAggregateKey!)}
                  >
                    Show all {CNV1_SCALE_NODE_COUNT} nodes ({cell.hiddenNodeCount} more)
                  </button>
                ) : null}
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
            ) : null}
          </div>
        );
      })}
    </section>
  );
}

function AggregateChip({
  count,
  role,
  flagged,
  onOpen,
  onToggle,
}: {
  count: number;
  role: string;
  flagged?: DemoCondition;
  onOpen: () => void;
  onToggle: () => void;
}) {
  const chipHealth = objectHealthFromCondition(flagged);
  const chip = (
    <span className={`ocs-topo-explorer__chip${flagged ? ` ocs-topo-explorer__chip--${flagged.severity}` : ""}`}>
      <button type="button" className="ocs-topo-explorer__chip-summary" onClick={onOpen}>
        <span className="ocs-topo-explorer__chip-text">
          {count} × {role}
        </span>
        <CardStatusIcon status={chipHealth.status} ariaLabel={chipHealth.ariaLabel} />
      </button>
      <button
        type="button"
        className="ocs-topo-explorer__chip-expand"
        onClick={onToggle}
        aria-label={`Expand ${role} on each node`}
      >
        Expand
      </button>
    </span>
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
  const health = objectHealthFromCondition(flagged);
  const cardButton = (
    <button
      type="button"
      data-topo-id={card.id}
      className={`ocs-topo-explorer__card${selected ? " ocs-topo-explorer__card--selected" : ""}${flagged ? ` ocs-topo-explorer__card--${flagged.severity}` : ""}`}
      onClick={(event) => {
        event.stopPropagation();
        onOpen(card);
      }}
    >
      <span className="ocs-topo-explorer__card-role">
        <span>{card.role}</span>
        <CardStatusIcon status={health.status} ariaLabel={health.ariaLabel} />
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
  nmstateBlocked,
  onTabChange,
  onClose,
  onOpenCard,
  onOpenPhysical,
  onEditNetwork,
  resolveCards,
  resolveNetwork,
  sessionRecordByNetworkId,
  onOpenList,
  onOpenCondition,
}: {
  drawer: ExplorerDrawer;
  tab: string;
  nmstateBlocked: boolean;
  onTabChange: (tab: string) => void;
  onClose: () => void;
  onOpenCard: (card: Cnv1Card) => void;
  onOpenPhysical: (item: Cnv1PhysicalItem) => void;
  onEditNetwork?: (session: TopologyEditorSession) => void;
  resolveCards: CardsForNetwork;
  resolveNetwork: (id: string) => Cnv1Network | undefined;
  sessionRecordByNetworkId: Map<string, UdnRecord>;
  onOpenList?: (record: UdnRecord) => void;
  onOpenCondition?: (condition: DemoCondition) => void;
}) {
  const drawerNmstateGate = nmstateBlocked && topologyDrawerNeedsNmState(drawer);
  const network = drawer.type === "network" ? resolveNetwork(drawer.networkId) : undefined;
  const networkInsight =
    drawer.type === "network" ? primaryCondition(conditionsForNetwork(drawer.networkId)) : undefined;
  const title =
    drawer.type === "network"
      ? (network?.label ?? "Network")
      : drawer.type === "card"
        ? drawer.card.label
        : drawer.type === "physical"
          ? drawer.item.label
          : drawer.condition.object;
  const subtitle =
    drawer.type === "network"
      ? network
        ? network.kind === "default"
          ? network.topology
          : `${network.kind} · ${network.topology}`
        : ""
      : drawer.type === "card"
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
  if (drawer.type === "network") {
    return (
      <>
        <DrawerHead>
          <div>
            <span className="ocs-topo-explorer__drawer-title-row">
              <Title headingLevel="h3" size="md">
                {title}
              </Title>
              {networkInsight ? (
                <Label isCompact color={conditionStatusLabelColor(networkInsight.severity)}>
                  {networkInsight.statusLabel}
                </Label>
              ) : (
                <Label isCompact color="green" icon={<CheckCircleIcon aria-hidden />}>
                  Healthy
                </Label>
              )}
            </span>
            <span className="ocs-topo-explorer__ns">{subtitle}</span>
          </div>
          <DrawerActions>
            <DrawerCloseButton onClose={onClose} />
          </DrawerActions>
        </DrawerHead>
        <DrawerPanelBody>
          <NetworkDetails
            networkId={drawer.networkId}
            sessionRecord={sessionRecordByNetworkId.get(drawer.networkId)}
            resolveNetwork={resolveNetwork}
            resolveCards={resolveCards}
            onEditNetwork={onEditNetwork}
            onOpenList={onOpenList}
            onOpenCondition={onOpenCondition}
          />
        </DrawerPanelBody>
      </>
    );
  }
  if (drawerNmstateGate) {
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
          <div className="ocs-topo-explorer__drawer-body">
            <NmStateCapabilityInlineAlert actionLabel="view node-scoped details for this object" />
          </div>
        </DrawerPanelBody>
      </>
    );
  }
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
              <CardOverview card={drawer.card} onEditNetwork={onEditNetwork} resolveNetwork={resolveNetwork} />
            ) : drawer.type === "physical" ? (
              <PhysicalOverview item={drawer.item} />
            ) : drawer.type === "condition" ? (
              <ConditionOverview condition={drawer.condition} onEditNetwork={onEditNetwork} />
            ) : null}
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
          {drawer.type === "card" || drawer.type === "physical" ? (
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
          ) : null}
        </Tabs>
      </DrawerPanelBody>
    </>
  );
}

function CardOverview({
  card,
  onEditNetwork,
  resolveNetwork,
}: {
  card: Cnv1Card;
  onEditNetwork?: (session: TopologyEditorSession) => void;
  resolveNetwork: (id: string) => Cnv1Network | undefined;
}) {
  const network = resolveNetwork(card.networkId);
  const session = editorForCard(card, network);
  const flagged = primaryCondition(conditionsForCard(card));
  const listPath = network ? explorerNetworkListPath(network) : null;
  return (
    <div className="ocs-topo-explorer__drawer-body">
      {flagged ? <ConditionAlert condition={flagged} /> : null}
      {listPath ? (
        <p className="pf-v6-u-mb-md">
          <Button variant="link" component={Link} to={listPath} icon={<ExternalLinkAltIcon />} iconPosition="right">
            Open full resource page
          </Button>
        </p>
      ) : null}
      <DescriptionList isCompact>
        <DescriptionListGroup>
          <DescriptionListTerm>
            <span className="ocs-topo-explorer__term">
              Resource type
              {onEditNetwork && session && CONNECTIVITY_ROLES.has(card.role) ? (
                <EditPencil label={`Edit ${card.label}`} onEdit={() => onEditNetwork(session)} />
              ) : null}
            </span>
          </DescriptionListTerm>
          <DescriptionListDescription>{card.role}</DescriptionListDescription>
        </DescriptionListGroup>
        {card.namespace ? (
          <DescriptionListGroup>
            <DescriptionListTerm>Namespace</DescriptionListTerm>
            <DescriptionListDescription>{card.namespace}</DescriptionListDescription>
          </DescriptionListGroup>
        ) : null}
        <DescriptionListGroup>
          <DescriptionListTerm>
            <span className="ocs-topo-explorer__term">
              Network
              {onEditNetwork && session && !CONNECTIVITY_ROLES.has(card.role) ? (
                <EditPencil label={`Edit ${network?.label ?? "network"}`} onEdit={() => onEditNetwork(session)} />
              ) : null}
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
  const health = objectHealthFromCondition(flagged);
  const button = (
    <button
      type="button"
      data-topo-id={item.id}
      className={`ocs-topo-explorer__card${selected ? " ocs-topo-explorer__card--selected" : ""}${flagged ? ` ocs-topo-explorer__card--${flagged.severity}` : ""}`}
      onClick={() => onOpen(item)}
    >
      <span className="ocs-topo-explorer__card-role">
        <span>{item.kind}</span>
        <CardStatusIcon status={health.status} ariaLabel={health.ariaLabel} />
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
        {path.filter((other) => other.id).map((other) => {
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

function InsightsPanel({
  conditions,
  rules,
  onOpen,
}: {
  conditions: DemoCondition[];
  rules: DemoInsightRule[];
  onOpen: (condition: DemoCondition) => void;
}) {
  return (
    <div className="ocs-topo-explorer__insights">
      <h3 className="ocs-topo-explorer__heading">Evaluation rules</h3>
      <p className="ocs-topo-explorer__empty pf-v6-u-mb-md">
        Rules run against cluster networking state. Each rule lists the scope it evaluates and what it checks for.
      </p>
      <table className="ocs-topo-explorer__table pf-v6-u-mb-lg">
        <thead>
          <tr>
            <th>Rule</th>
            <th>Severity</th>
            <th>Scope</th>
            <th>Summary</th>
          </tr>
        </thead>
        <tbody>
          {rules.map((rule) => (
            <tr key={rule.id}>
              <td>{rule.name}</td>
              <td>
                <StatusGlyph severity={rule.severity} label={rule.severity === "danger" ? "Failed" : "Degraded"} />
              </td>
              <td>{rule.scope}</td>
              <td>{rule.summary}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3 className="ocs-topo-explorer__heading">Active insights</h3>
      {conditions.length === 0 ? (
        <SnapshotNote
          title="No insights"
          body="Nothing is flagged on this selection. Active insights appear when a rule matches an object in the topology."
        />
      ) : (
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
      )}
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
  const session = editSessionForCondition(condition);
  const nadPath =
    condition.id === "mtu-mismatch" ? nadDetailPath("tenant-a", "machinenet") : null;
  return (
    <div className="ocs-topo-explorer__drawer-body">
      <ConditionAlert condition={condition} />
      {nadPath ? (
        <p className="pf-v6-u-mb-md">
          <Button variant="link" component={Link} to={nadPath}>
            Open NAD details
          </Button>
        </p>
      ) : null}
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
  healthFilter,
  onOpen,
  onEditNetwork,
}: {
  networks: Cnv1Network[];
  sessionOverlayIds: Set<string>;
  query: string;
  healthFilter: TopologyHealthFilter;
  onOpen: (networkId: string) => void;
  onEditNetwork?: (session: TopologyEditorSession) => void;
}) {
  const needle = query.toLowerCase();
  const rows = networks.filter((network) => {
    if (!needle) return true;
    return `${network.label} ${network.kind} ${network.topology} ${network.namespace ?? ""}`.toLowerCase().includes(needle);
  });
  if (rows.length === 0) {
    return (
      <p className="ocs-topo-explorer__empty">
        No networks match{healthFilter !== "all" ? ` for health filter “${healthFilterLabel(healthFilter)}”` : ""}.
      </p>
    );
  }
  return (
    <div className="ocs-topo-explorer__catalog">
      <OcsPrototypeListTable ariaLabel="Networks">
        <Thead>
          <Tr>
            <Th>Name</Th>
            <Th>Health</Th>
            <Th>Kind</Th>
            <Th>Topology</Th>
            <Th>Namespace</Th>
            <Th aria-label="Actions" />
          </Tr>
        </Thead>
        <Tbody>
          {rows.map((network) => {
            const session = editorFromNetwork(network);
            const condition = primaryCondition(conditionsForNetwork(network.id));
            const health = objectHealthFromCondition(condition);
            const listPath = explorerNetworkListPath(network);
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
                    {listPath ? (
                      <Button variant="link" isInline component={Link} to={listPath}>
                        Full page
                      </Button>
                    ) : null}
                  </span>
                </Td>
                <Td dataLabel="Health">
                  <CardStatusIcon status={health.status} ariaLabel={health.ariaLabel} />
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
  onOpenCondition,
  resolveNetwork,
  resolveCards,
}: {
  networkId: string;
  sessionRecord?: UdnRecord;
  onEditNetwork?: (session: TopologyEditorSession) => void;
  onOpenList?: (record: UdnRecord) => void;
  onOpenCondition?: (condition: DemoCondition) => void;
  resolveNetwork: (id: string) => Cnv1Network | undefined;
  resolveCards: CardsForNetwork;
}) {
  const network = resolveNetwork(networkId);
  if (!network) return null;
  const session = editorFromNetwork(network);
  const cards = resolveCards(network.id);
  const insights = conditionsForNetwork(networkId);
  const primary = primaryCondition(insights);
  const health = objectHealthFromCondition(primary);
  const listPath = explorerNetworkListPath(network, sessionRecord);
  const showNadList = insights.some((condition) => condition.id === "mtu-mismatch");
  const drawerLinks = [
    listPath ? { key: "resource", label: "Open full resource page", to: listPath, external: true } : null,
    showNadList
      ? { key: "nad-list", label: "Open NetworkAttachmentDefinitions", to: NAD_LIST_PATH, external: false }
      : null,
    onOpenCondition && primary
      ? { key: "insight", label: "Open insight overview", onClick: () => onOpenCondition(primary) }
      : null,
  ].filter(Boolean) as Array<
    | { key: string; label: string; to: string; external: boolean }
    | { key: string; label: string; onClick: () => void }
  >;
  return (
    <div className="ocs-topo-explorer__drawer-body">
      {insights.map((condition) => (
        <ConditionAlert key={condition.id} condition={condition} />
      ))}
      {drawerLinks.length > 0 ? (
        <Flex
          className="ocs-topo-explorer__drawer-links"
          direction={{ default: "column" }}
          alignItems={{ default: "alignItemsFlexStart" }}
          gap={{ default: "gapSm" }}
        >
          {drawerLinks.map((entry) =>
            "to" in entry ? (
              <Button
                key={entry.key}
                variant="link"
                isInline
                component={Link}
                to={entry.to}
                icon={entry.external ? <ExternalLinkAltIcon /> : undefined}
                iconPosition={entry.external ? "right" : undefined}
              >
                {entry.label}
              </Button>
            ) : (
              <Button key={entry.key} variant="link" isInline onClick={entry.onClick}>
                {entry.label}
              </Button>
            )
          )}
        </Flex>
      ) : null}
      <DescriptionList isCompact className="ocs-topo-explorer__drawer-links-dl">
        <DescriptionListGroup>
          <DescriptionListTerm>Health</DescriptionListTerm>
          <DescriptionListDescription>
            <span className="ocs-topo-explorer__tree-label">
              <CardStatusIcon status={health.status} ariaLabel={health.ariaLabel} />
              {primary ? primary.statusLabel : "Healthy"}
            </span>
          </DescriptionListDescription>
        </DescriptionListGroup>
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
