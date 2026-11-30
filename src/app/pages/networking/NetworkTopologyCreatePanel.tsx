import { Modal, ModalBody, ModalHeader } from "@patternfly/react-core";
import NodeNetworkConfigurationWizard from "./NodeNetworkConfigurationWizard";
import { TopologyLightSpeedAction } from "./topology/TopologyLightSpeedAction";
import { topologyLightspeedContext } from "./topology/topologyLightspeed";
import {
  CreateClusterUdnForm,
  CreateNadForm,
  CreateNncpForm,
  CreateUdnForm,
  type NetworkCreateResource,
} from "./networkingCreateModals";
import type { NadRecord, NncpRecord, UdnRecord } from "./networkingMockData";

export const CREATE_RESOURCE_TITLES: Record<NetworkCreateResource, string> = {
  "node-network-configuration": "Node network configuration",
  "network-attachment-definition": "Create NetworkAttachmentDefinition",
  "user-defined-network": "Create UserDefinedNetwork",
  "cluster-user-defined-network": "Create ClusterUserDefinedNetwork",
  "node-network-configuration-policy": "Create NodeNetworkConfigurationPolicy",
};

const CREATE_LIGHTSPEED_SCENARIO: Record<NetworkCreateResource, string> = {
  "node-network-configuration": "nnc",
  "network-attachment-definition": "nad",
  "user-defined-network": "udn",
  "cluster-user-defined-network": "cudn",
  "node-network-configuration-policy": "nncp",
};

const CREATE_MODAL_TITLE_ID = "net-topo-create-modal-title";

function CreatePanelLightSpeedAssist({ resource }: { resource: NetworkCreateResource }) {
  return (
    <div className="ocs-net-topo-create-panel__lightspeed">
      <TopologyLightSpeedAction
        contextKey={topologyLightspeedContext("create", CREATE_LIGHTSPEED_SCENARIO[resource])}
        intent="create"
        variant="link"
        isInline
      >
        Draft with LightSpeed
      </TopologyLightSpeedAction>
    </div>
  );
}

export type NetworkTopologyNncWizardProps = {
  activeStep: number;
  onActiveStepChange: (step: number) => void;
  physicalNetworkName: string;
  onPhysicalNetworkNameChange: (value: string) => void;
  onCreate: () => void;
  onOpen?: () => void;
};

type NetworkTopologyCreatePanelProps = {
  resource: NetworkCreateResource;
  onClose: () => void;
  nncWizard?: NetworkTopologyNncWizardProps;
  onNadCreated?: (record: NadRecord) => void;
  onUdnCreated?: (record: UdnRecord) => void;
  onCudnCreated?: (record: UdnRecord) => void;
  onNncpCreated?: (record: NncpRecord) => void;
};

export default function NetworkTopologyCreatePanel({
  resource,
  onClose,
  nncWizard,
  onNadCreated,
  onUdnCreated,
  onCudnCreated,
  onNncpCreated,
}: NetworkTopologyCreatePanelProps) {
  if (resource === "node-network-configuration" && nncWizard) {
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
      className="ocs-nnc-create-modal"
      variant="large"
      isOpen
      onClose={onClose}
      aria-labelledby={CREATE_MODAL_TITLE_ID}
    >
      <ModalHeader title={CREATE_RESOURCE_TITLES[resource]} labelId={CREATE_MODAL_TITLE_ID} />
      <ModalBody>
        {resource === "network-attachment-definition" ? (
          <CreateNadForm
            onCancel={onClose}
            actionExtra={<CreatePanelLightSpeedAssist resource={resource} />}
            onCreated={(record) => {
              onNadCreated?.(record);
              onClose();
            }}
          />
        ) : null}
        {resource === "user-defined-network" ? (
          <CreateUdnForm
            onCancel={onClose}
            actionExtra={<CreatePanelLightSpeedAssist resource={resource} />}
            onCreated={(record) => {
              onUdnCreated?.(record);
              onClose();
            }}
          />
        ) : null}
        {resource === "cluster-user-defined-network" ? (
          <CreateClusterUdnForm
            onCancel={onClose}
            actionExtra={<CreatePanelLightSpeedAssist resource={resource} />}
            onCreated={(record) => {
              onCudnCreated?.(record);
              onClose();
            }}
          />
        ) : null}
        {resource === "node-network-configuration-policy" ? (
          <CreateNncpForm
            onCancel={onClose}
            actionExtra={<CreatePanelLightSpeedAssist resource={resource} />}
            onCreated={(record) => {
              onNncpCreated?.(record);
              onClose();
            }}
          />
        ) : null}
      </ModalBody>
    </Modal>
  );
}
