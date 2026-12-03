import { useCallback, useMemo, useState } from "react";
import { Content } from "@patternfly/react-core";
import { useToast } from "../../contexts/ToastContext";
import { usePrototypeDemo } from "../../contexts/PrototypeDemoContext";
import NetworkTopologyPanel from "./NetworkTopologyPanel";
import NetworkTopologyCreatePanel from "./NetworkTopologyCreatePanel";
import TopologyExplorer from "./topology/TopologyExplorer";
import { OpenWorkerNodeModal } from "./OpenWorkerNodeModal";
import {
  RemoveWorkerNodeGroupModal,
  type WorkerNodeRemovalTarget,
} from "./RemoveWorkerNodeGroupModal";
import { topologyWorkerCatalogFromGroups } from "./networkTopologyData";
import { NNC_WIZARD_STEPS } from "./NodeNetworkConfigurationWizard";
import {
  NetworkResourceCreateDropdown,
  type TopologyEditorKind,
} from "./networkingCreateModals";
import { CreateSelectionConflictModal } from "./CreateSelectionConflictModal";
import type { TopologyEditorSession } from "./topologyEditor";
import {
  nadDetailPath,
  nncpDetailPath,
  type UdnRecord,
  udnDetailPath,
  upsertUdnFromTopologyEdit,
} from "./networkingMockData";
import { networkById } from "./topology/cnv1Model";
import { isSessionNetworkId } from "./topology/topologySessionOverlay";
import { CNV1_SNAPSHOT_CREATE_NOTE, topologyResourceCreatedToast } from "./topology/topologyCreateFeedback";
import NmStateOperatorBlockedState from "./NmStateOperatorBlockedState";
import { NetworkingPageShell } from "./networkingShared";
import { NetworkingTopologyTechPreviewAlert } from "./NetworkingTechPreview";
import { useNmStateDependencyBlocked } from "./useNmStateDependencyBlocked";
import { useNetworkTopologyState } from "./networkTopologyState";
import { useNodeNetworkConfigurationCreate } from "./useNodeNetworkConfigurationCreate";
import { useNodeNetworkViewMode } from "./useNodeNetworkViewMode";

type NodeNetworkConfigurationStageProps = {
  pushToast: ReturnType<typeof useToast>["pushToast"];
  dismissToast: ReturnType<typeof useToast>["dismissToast"];
  /** Render the Topology page chrome with Create next to the title. */
  wrapInPageShell?: boolean;
};

export default function NodeNetworkConfigurationStage({
  pushToast,
  dismissToast,
  wrapInPageShell = false,
}: NodeNetworkConfigurationStageProps) {
  const { networkingRelease } = usePrototypeDemo();
  const nmstateBlocked = useNmStateDependencyBlocked();
  const { viewMode, setViewMode } = useNodeNetworkViewMode();
  const {
    scale,
    groups,
    standaloneResources,
    crossEdges,
    networkNodeAssignments,
    revealedGroupIds,
    provisionGeneration,
    fitContentToken,
    setGroups,
    setStandaloneResources,
    setCrossEdges,
    setWorkerAssignedToNetwork,
    setTopologyDataScale,
    addLogicalNetwork,
    attachStandaloneToGroup,
    revealWorkerGroups,
    hideWorkerGroups,
    applyResourceLifecycleAction,
  } = useNetworkTopologyState();
  const [workerNodeModalOpen, setWorkerNodeModalOpen] = useState(false);
  const [sessionOverlayNetworks, setSessionOverlayNetworks] = useState<UdnRecord[]>([]);
  const [snapshotNetworkPatches, setSnapshotNetworkPatches] = useState<Record<string, UdnRecord>>({});
  const [workerRemovalTarget, setWorkerRemovalTarget] = useState<WorkerNodeRemovalTarget | null>(null);
  const [editor, setEditor] = useState<TopologyEditorSession | null>(null);
  const [editorConflictOpen, setEditorConflictOpen] = useState(false);
  const [pendingEditorAction, setPendingEditorAction] = useState<(() => void) | null>(null);
  const activeCreateResource = editor?.mode === "create" ? editor.kind : null;
  const guardEditor = useCallback(
    (action: () => void) => {
      if (editor) {
        setPendingEditorAction(() => action);
        setEditorConflictOpen(true);
        return;
      }
      action();
    },
    [editor]
  );
  const {
    openFormWizard,
    activeStep,
    setActiveStep,
    physicalNetworkName,
    setPhysicalNetworkName,
    handleCreateConfiguration,
  } = useNodeNetworkConfigurationCreate(pushToast, dismissToast, {
    successTitle: (configName) =>
      networkingRelease === "5.2"
        ? `Successfully created node network configuration for ${configName}. ${CNV1_SNAPSHOT_CREATE_NOTE} Open Node network configuration to continue.`
        : `Successfully created node network configuration for ${configName}. Assign worker nodes from the topology Assigned Nodes tab.`,
  });

  const openEditor = useCallback(
    (session: TopologyEditorSession) => {
      setEditor(session);
      if (session.kind === "node-network-configuration") openFormWizard();
    },
    [openFormWizard]
  );

  const handleAttachStandaloneToGroup = useCallback(
    (resourceId: string, groupId: string, connectToResourceId?: string) => {
      const standalone = attachStandaloneToGroup(resourceId, groupId, connectToResourceId);
      if (!standalone) return;
      pushToast({
        variant: "info",
        title: `Attached ${standalone.label} to ${standalone.targetNodeLabel}.`,
      });
    },
    [attachStandaloneToGroup, pushToast]
  );

  const handleAddWorkersToTopology = useCallback(
    (workerIds: string[]) => {
      revealWorkerGroups(workerIds);
      const count = workerIds.length;
      pushToast({
        variant: "success",
        title: `Added ${count} worker node${count === 1 ? "" : "s"} to the topology.`,
      });
    },
    [revealWorkerGroups, pushToast]
  );

  const requestRemoveWorkerGroup = useCallback(
    (worker: { id: string; shortName: string; hostname: string }) => {
      setWorkerRemovalTarget({
        id: worker.id,
        shortName: worker.shortName,
        hostname: worker.hostname,
      });
    },
    []
  );

  const confirmRemoveWorkerGroup = useCallback(
    (workerId: string) => {
      const worker = topologyWorkerCatalogFromGroups(groups).find((entry) => entry.id === workerId);
      hideWorkerGroups([workerId]);
      pushToast({
        variant: "success",
        title: worker
          ? `Removed ${worker.shortName} from the topology.`
          : "Removed worker node group from the topology.",
      });
      setWorkerRemovalTarget(null);
    },
    [groups, hideWorkerGroups, pushToast]
  );

  const workerCatalog = useMemo(() => topologyWorkerCatalogFromGroups(groups), [groups]);

  const snapshotExplorer = networkingRelease === "5.2";
  const savedVerb = editor?.mode === "edit" ? "Updated" : "Created";

  const appendSessionOverlay = useCallback((record: UdnRecord) => {
    setSessionOverlayNetworks((current) => {
      const index = current.findIndex((row) => row.name === record.name && row.kind === record.kind);
      if (index >= 0) {
        const next = [...current];
        next[index] = record;
        return next;
      }
      return [...current, record];
    });
  }, []);

  const createPanel = editor ? (
    <NetworkTopologyCreatePanel
      session={editor}
      onClose={() => setEditor(null)}
      nncWizard={{
        activeStep,
        onActiveStepChange: setActiveStep,
        physicalNetworkName,
        onPhysicalNetworkNameChange: setPhysicalNetworkName,
        onCreate: handleCreateConfiguration,
        onOpen: openFormWizard,
      }}
      onNadCreated={(record) => {
        pushToast(
          topologyResourceCreatedToast({
            title: `${savedVerb} NetworkAttachmentDefinition ${record.name}.`,
            href: nadDetailPath(record.namespace, record.name),
            listPageName: "NetworkAttachmentDefinitions",
            snapshotView: snapshotExplorer,
          })
        );
      }}
      onUdnCreated={(record) => {
        if (snapshotExplorer && editor?.mode === "edit" && editor.initialName) {
          upsertUdnFromTopologyEdit(editor.initialName, record);
          if (editor.sourceNetworkId && !isSessionNetworkId(editor.sourceNetworkId)) {
            setSnapshotNetworkPatches((current) => ({
              ...current,
              [editor.sourceNetworkId as string]: record,
            }));
          } else {
            appendSessionOverlay(record);
          }
        } else if (snapshotExplorer) appendSessionOverlay(record);
        else addLogicalNetwork(record);
        pushToast(
          topologyResourceCreatedToast({
            title: snapshotExplorer
              ? `${savedVerb} UserDefinedNetwork ${record.name}.`
              : `${savedVerb} UserDefinedNetwork ${record.name}. Linked on the topology graph.`,
            href: udnDetailPath(record),
            listPageName: "UserDefinedNetworks",
            snapshotView: snapshotExplorer,
          })
        );
      }}
      onCudnCreated={(record) => {
        if (snapshotExplorer && editor?.mode === "edit" && editor.initialName) {
          const snapshotBase =
            editor.sourceNetworkId && !isSessionNetworkId(editor.sourceNetworkId)
              ? networkById(editor.sourceNetworkId)
              : undefined;
          const merged = snapshotBase
            ? { ...record, topology: snapshotBase.topology }
            : record;
          upsertUdnFromTopologyEdit(editor.initialName, merged);
          if (editor.sourceNetworkId && !isSessionNetworkId(editor.sourceNetworkId)) {
            setSnapshotNetworkPatches((current) => ({
              ...current,
              [editor.sourceNetworkId as string]: merged,
            }));
          } else {
            appendSessionOverlay(merged);
          }
        } else if (snapshotExplorer) appendSessionOverlay(record);
        else addLogicalNetwork(record);
        pushToast(
          topologyResourceCreatedToast({
            title: snapshotExplorer
              ? `${savedVerb} ClusterUserDefinedNetwork ${record.name}.`
              : `${savedVerb} ClusterUserDefinedNetwork ${record.name}. Linked on the topology graph.`,
            href: udnDetailPath(record),
            listPageName: "UserDefinedNetworks",
            snapshotView: snapshotExplorer,
          })
        );
      }}
      onNncpCreated={(record) => {
        pushToast(
          topologyResourceCreatedToast({
            title: `${savedVerb} NodeNetworkConfigurationPolicy ${record.name}.`,
            href: nncpDetailPath(record.name),
            listPageName: "NodeNetworkConfigurationPolicy",
            snapshotView: snapshotExplorer,
          })
        );
      }}
    />
  ) : null;

  const editorConflict = (
    <CreateSelectionConflictModal
      isOpen={editorConflictOpen}
      onKeepEditing={() => {
        setPendingEditorAction(null);
        setEditorConflictOpen(false);
      }}
      onCloseForm={() => {
        const action = pendingEditorAction;
        setPendingEditorAction(null);
        setEditorConflictOpen(false);
        setEditor(null);
        action?.();
      }}
    />
  );

  if (networkingRelease === "5.2") {
    return (
      <>
        <NetworkingPageShell
          title="Network configuration"
          path="/networking/topology"
          className="ocs-net-topo-page"
          createButton={
            <NetworkResourceCreateDropdown
              scope="network-config-phase1"
              toggleLabel="Create network"
              onSelect={(kind: TopologyEditorKind) => {
                guardEditor(() => openEditor({ kind, mode: "create" }));
              }}
            />
          }
          extraHeader={<NetworkingTopologyTechPreviewAlert snapshotExplorer />}
        >
          <TopologyExplorer
            guard={guardEditor}
            onEditNetwork={(session) => openEditor(session)}
            sessionOverlayNetworks={sessionOverlayNetworks}
            snapshotNetworkPatches={snapshotNetworkPatches}
          />
        </NetworkingPageShell>
        {createPanel}
        {editorConflict}
      </>
    );
  }

  const panel = nmstateBlocked ? (
    <NmStateOperatorBlockedState surfaceName="Topology" />
  ) : (
    <div className="ocs-nnc-stage">
      <NetworkTopologyPanel
        groups={groups}
        standaloneResources={standaloneResources}
        crossEdges={crossEdges}
        networkNodeAssignments={networkNodeAssignments}
        revealedGroupIds={revealedGroupIds}
        onStandaloneResourcesChange={setStandaloneResources}
        onCrossEdgesChange={setCrossEdges}
        onWorkerAssignmentChange={setWorkerAssignedToNetwork}
        onGroupsChange={setGroups}
        onResourceLifecycleAction={applyResourceLifecycleAction}
        onAttachStandaloneToGroup={handleAttachStandaloneToGroup}
        onOpenWorkerNodeModal={() => setWorkerNodeModalOpen(true)}
        onRequestRemoveWorkerGroup={requestRemoveWorkerGroup}
        topologyScale={scale}
        onTopologyScaleChange={setTopologyDataScale}
        fitContentToken={fitContentToken}
        highlightResourceSuffix={provisionGeneration > 0 ? "br-localnet" : undefined}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        activeStep={NNC_WIZARD_STEPS[activeStep]?.id}
        physicalNetworkName={physicalNetworkName}
        hideToolbarCreateActions={wrapInPageShell}
        activeCreateResource={activeCreateResource}
        onActiveCreateResourceChange={(resource) => {
          setEditor(resource ? { kind: resource, mode: "create" } : null);
          if (resource === "node-network-configuration") openFormWizard();
        }}
        nncWizard={{
          activeStep,
          onActiveStepChange: setActiveStep,
          physicalNetworkName,
          onPhysicalNetworkNameChange: setPhysicalNetworkName,
          onCreate: handleCreateConfiguration,
          onOpen: openFormWizard,
        }}
        onNadCreated={(record) => {
          pushToast({
            variant: "success",
            title: `Created NetworkAttachmentDefinition ${record.name}.`,
            href: nadDetailPath(record.namespace, record.name),
          });
        }}
        onUdnCreated={(record) => {
          addLogicalNetwork(record);
          pushToast({
            variant: "success",
            title: `Created UserDefinedNetwork ${record.name}. Linked on the topology graph.`,
          });
        }}
        onCudnCreated={(record) => {
          addLogicalNetwork(record);
          pushToast({
            variant: "success",
            title: `Created ClusterUserDefinedNetwork ${record.name}. Linked on the topology graph.`,
          });
        }}
        onNncpCreated={(record) => {
          pushToast({
            variant: "success",
            title: `Created NodeNetworkConfigurationPolicy ${record.name}.`,
            href: "/networking/nodenetworkconfigurationpolicy",
          });
        }}
      />
    </div>
  );

  const modals = (
    <>
      <OpenWorkerNodeModal
        isOpen={workerNodeModalOpen}
        onClose={() => setWorkerNodeModalOpen(false)}
        workers={workerCatalog}
        revealedGroupIds={revealedGroupIds}
        onAddWorkers={handleAddWorkersToTopology}
        onRequestRemoveWorker={(worker) => {
          setWorkerNodeModalOpen(false);
          requestRemoveWorkerGroup(worker);
        }}
      />
      <RemoveWorkerNodeGroupModal
        target={workerRemovalTarget}
        onClose={() => setWorkerRemovalTarget(null)}
        onConfirm={confirmRemoveWorkerGroup}
      />
    </>
  );

  if (wrapInPageShell) {
    return (
      <>
        <NetworkingPageShell
          title="Network configuration"
          path="/networking/topology"
          className="ocs-net-topo-page"
          extraHeader={
            <>
              <Content component="p" className="ocs-net-topo-page-desc">
                See how this cluster network is configured and where traffic is allowed. Right-click the canvas for additional actions.
              </Content>
              <NetworkingTopologyTechPreviewAlert />
            </>
          }
        >
          {panel}
        </NetworkingPageShell>
        {modals}
      </>
    );
  }

  return (
    <>
      {panel}
      {modals}
    </>
  );
}
