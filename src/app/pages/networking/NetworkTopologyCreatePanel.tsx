import { Modal, ModalBody, ModalHeader } from "@patternfly/react-core";
import NodeNetworkConfigurationWizard from "./NodeNetworkConfigurationWizard";
import { CreateLightSpeedAssist } from "./networkingCreateLightSpeedAssist";
import { NetworkPolicyModalForm } from "./NetworkPolicyFormPage";
import {
  CreateClusterUdnForm,
  CreateNadForm,
  CreateNncpForm,
  CreateUdnForm,
  type NetworkCreateResource,
} from "./networkingCreateModals";
import type { NadRecord, NncpRecord, UdnRecord } from "./networkingMockData";
import { TopologyRouteForm, TopologyServiceForm } from "./topologyShellForms";
import { editorTitle, type TopologyEditorSession } from "./topologyEditor";

export const CREATE_RESOURCE_TITLES: Record<NetworkCreateResource, string> = {
  "node-network-configuration": "Node network configuration",
  "network-attachment-definition": "Create NetworkAttachmentDefinition",
  "user-defined-network": "Create UserDefinedNetwork",
  "cluster-user-defined-network": "Create ClusterUserDefinedNetwork",
  "node-network-configuration-policy": "Create NodeNetworkConfigurationPolicy",
};

const CREATE_MODAL_TITLE_ID = "net-topo-create-modal-title";

export type NetworkTopologyNncWizardProps = {
  activeStep: number;
  onActiveStepChange: (step: number) => void;
  physicalNetworkName: string;
  onPhysicalNetworkNameChange: (value: string) => void;
  onCreate: () => void;
  onOpen?: () => void;
};

type NetworkTopologyCreatePanelProps = {
  resource?: NetworkCreateResource;
  session?: TopologyEditorSession;
  onClose: () => void;
  nncWizard?: NetworkTopologyNncWizardProps;
  onNadCreated?: (record: NadRecord) => void;
  onUdnCreated?: (record: UdnRecord) => void;
  onCudnCreated?: (record: UdnRecord) => void;
  onNncpCreated?: (record: NncpRecord) => void;
};

export default function NetworkTopologyCreatePanel({
  resource,
  session: sessionProp,
  onClose,
  nncWizard,
  onNadCreated,
  onUdnCreated,
  onCudnCreated,
  onNncpCreated,
}: NetworkTopologyCreatePanelProps) {
  const session: TopologyEditorSession | null =
    sessionProp ?? (resource ? { kind: resource, mode: "create" } : null);
  if (!session) return null;
  const resourceKind = session.kind;

  if (resourceKind === "node-network-configuration" && nncWizard) {
    return (
      <NodeNetworkConfigurationWizard
        variant="overlay"
        activeStep={nncWizard.activeStep}
        physicalNetworkName={nncWizard.physicalNetworkName}
        onActiveStepChange={nncWizard.onActiveStepChange}
        onPhysicalNetworkNameChange={nncWizard.onPhysicalNetworkNameChange}
        onClose={onClose}
        onCreate={() => {
          nncWizard.onCreate();
          onClose();
        }}
      />
    );
  }

  return (
    <Modal
      className="ocs-nnc-create-modal ocs-topology-editor-modal"
      backdropClassName="ocs-topology-editor-backdrop"
      variant="large"
      isOpen
      onClose={onClose}
      aria-labelledby={CREATE_MODAL_TITLE_ID}
    >
      <ModalHeader title={editorTitle(session)} labelId={CREATE_MODAL_TITLE_ID} />
      <ModalBody>
        {resourceKind === "network-attachment-definition" ? (
          <CreateNadForm
            key={`${session.mode}-${session.initialName ?? ""}`}
            mode={session.mode}
            initialName={session.initialName}
            initialNamespace={session.initialNamespace}
            onCancel={onClose}
            actionExtra={<CreateLightSpeedAssist resource={resourceKind} />}
            onCreated={(record) => {
              onNadCreated?.(record);
              onClose();
            }}
          />
        ) : null}
        {resourceKind === "user-defined-network" ? (
          <CreateUdnForm
            key={`${session.mode}-${session.initialName ?? ""}`}
            mode={session.mode}
            initialName={session.initialName}
            initialNamespace={session.initialNamespace}
            onCancel={onClose}
            actionExtra={<CreateLightSpeedAssist resource={resourceKind} />}
            onCreated={(record) => {
              onUdnCreated?.(record);
              onClose();
            }}
          />
        ) : null}
        {resourceKind === "cluster-user-defined-network" ? (
          <CreateClusterUdnForm
            key={`${session.mode}-${session.initialName ?? ""}`}
            mode={session.mode}
            initialName={session.initialName}
            onCancel={onClose}
            actionExtra={<CreateLightSpeedAssist resource={resourceKind} />}
            onCreated={(record) => {
              onCudnCreated?.(record);
              onClose();
            }}
          />
        ) : null}
        {resourceKind === "node-network-configuration-policy" ? (
          <CreateNncpForm
            key={`${session.mode}-${session.initialName ?? ""}`}
            mode={session.mode}
            initialName={session.initialName}
            onCancel={onClose}
            actionExtra={<CreateLightSpeedAssist resource={resourceKind} />}
            onCreated={(record) => {
              onNncpCreated?.(record);
              onClose();
            }}
          />
        ) : null}
        {resourceKind === "service" ? (
          <TopologyServiceForm key={`${session.mode}-${session.initialName ?? "new"}`} session={session} onCancel={onClose} onDone={onClose} />
        ) : null}
        {resourceKind === "route" ? (
          <TopologyRouteForm key={`${session.mode}-${session.initialName ?? "new"}`} session={session} onCancel={onClose} onDone={onClose} />
        ) : null}
        {resourceKind === "network-policy" || resourceKind === "multi-network-policy" ? (
          <NetworkPolicyModalForm
            kind={resourceKind === "multi-network-policy" ? "MultiNetworkPolicy" : "NetworkPolicy"}
            onCancel={onClose}
            onDone={onClose}
          />
        ) : null}
      </ModalBody>
    </Modal>
  );
}
