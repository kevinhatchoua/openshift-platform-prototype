import { useState } from "react";
import {
  Button,
  Content,
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  Flex,
  Form,
  FormGroup,
  FormSelect,
  FormSelectOption,
  Modal,
  TextInput,
  Wizard,
  WizardFooterWrapper,
  WizardHeader,
  WizardStep,
  useWizardContext,
} from "@patternfly/react-core";
import { CreateLightSpeedAssist } from "./networkingCreateLightSpeedAssist";
import type { TopologyStep } from "./networkTopologyTypes";

export const NNC_WIZARD_STEPS: { id: TopologyStep; name: string }[] = [
  { id: "network-identity", name: "Network identity" },
  { id: "nodes-configuration", name: "Nodes configuration" },
  { id: "uplink-connection", name: "Uplink connection" },
  { id: "settings", name: "Settings" },
  { id: "review", name: "Review and create" },
];

type StepContentProps = {
  physicalNetworkName: string;
  onPhysicalNetworkNameChange: (value: string) => void;
};

function NetworkIdentityStepContent({
  physicalNetworkName,
  onPhysicalNetworkNameChange,
}: StepContentProps) {
  return (
    <>
      <Content component="p" className="pf-v6-u-mb-lg">
        Let&apos;s configure Open vSwitch (OVS). First, to allow VirtualMachines (VMs) to connect to the data center
        network, a bridge must be created on the nodes. Then, you can expose access to the data center network through
        this bridge by defining a new VM network.
      </Content>
      <Form>
        <FormGroup label="Physical network name" isRequired fieldId="physical-network-name">
          <TextInput
            id="physical-network-name"
            value={physicalNetworkName}
            onChange={(_e, v) => onPhysicalNetworkNameChange(v)}
            type="text"
          />
        </FormGroup>
      </Form>
    </>
  );
}

function NodesConfigurationStepContent() {
  return (
    <>
      <Content component="p">
        Choose worker nodes where the OVS bridge <strong>br-localnet</strong> will be configured. Assign nodes from
        Network configuration after the configuration is created.
      </Content>
      <ul className="ocs-nnc-wizard__node-list pf-v6-u-mt-md">
        <li>worker-0 — Ready</li>
        <li>worker-1 — Ready</li>
        <li>worker-2 — Ready</li>
      </ul>
    </>
  );
}

function UplinkConnectionStepContent({
  physicalNetworkName,
  bondMode,
  onBondModeChange,
}: Pick<StepContentProps, "physicalNetworkName"> & {
  bondMode: string;
  onBondModeChange: (value: string) => void;
}) {
  return (
    <>
      <Content component="p">
        Configure the uplink from br-ex to <strong>{physicalNetworkName || "localnet-rzpi1d"}</strong> on worker-0.
        The host NIC is ens5. VLAN 100 is the data center uplink already on that node.
      </Content>
      <Form className="pf-v6-u-mt-md">
        <FormGroup label="VLAN ID" fieldId="vlan-id">
          <TextInput id="vlan-id" defaultValue="100" type="text" />
        </FormGroup>
        <FormGroup label="Interface" fieldId="uplink-if">
          <TextInput id="uplink-if" defaultValue="ens5" type="text" />
        </FormGroup>
        <FormGroup label="Bond mode" fieldId="bond-mode">
          <FormSelect id="bond-mode" value={bondMode} onChange={(_event, value) => onBondModeChange(value)}>
            <FormSelectOption value="active-backup" label="active-backup" />
            <FormSelectOption value="802.3ad" label="802.3ad" />
          </FormSelect>
        </FormGroup>
      </Form>
    </>
  );
}

function SettingsStepContent() {
  return (
    <Form>
      <FormGroup label="MTU" fieldId="mtu">
        <TextInput id="mtu" defaultValue="1500" type="text" />
      </FormGroup>
      <FormGroup label="IPAM mode" fieldId="ipam">
        <TextInput id="ipam" defaultValue="Disabled" type="text" isDisabled />
      </FormGroup>
    </Form>
  );
}

function NncWizardFooter() {
  const { activeStep, goToNextStep, goToPrevStep, close } = useWizardContext();
  const isFirstStep = activeStep?.id === NNC_WIZARD_STEPS[0].id;
  const isReview = activeStep?.id === "review";

  return (
    <WizardFooterWrapper className="ocs-nnc-wizard-footer">
      <Flex
        gap={{ default: "gapMd" }}
        alignItems={{ default: "alignItemsCenter" }}
        justifyContent={{ default: "justifyContentSpaceBetween" }}
        flexWrap={{ default: "wrap" }}
        className="ocs-nnc-wizard-footer__inner pf-v6-u-width-100"
      >
        <Flex gap={{ default: "gapMd" }} alignItems={{ default: "alignItemsCenter" }} flexWrap={{ default: "wrap" }}>
          <Button variant="secondary" isDisabled={isFirstStep} onClick={goToPrevStep}>
            Back
          </Button>
          <Button variant="primary" onClick={() => void goToNextStep()}>
            {isReview ? "Create" : "Next"}
          </Button>
          <Button variant="link" onClick={close}>
            Cancel
          </Button>
        </Flex>
        <CreateLightSpeedAssist resource="node-network-configuration" />
      </Flex>
    </WizardFooterWrapper>
  );
}

function ReviewStepContent({
  physicalNetworkName,
  bondMode,
}: Pick<StepContentProps, "physicalNetworkName"> & { bondMode: string }) {
  return (
    <DescriptionList isCompact>
      <DescriptionListGroup>
        <DescriptionListTerm>Physical network name</DescriptionListTerm>
        <DescriptionListDescription>{physicalNetworkName || "localnet-rzpi1d"}</DescriptionListDescription>
      </DescriptionListGroup>
      <DescriptionListGroup>
        <DescriptionListTerm>Nodes</DescriptionListTerm>
        <DescriptionListDescription>worker-0 (ip-10-0-24-42.us-east-2.compute.internal)</DescriptionListDescription>
      </DescriptionListGroup>
      <DescriptionListGroup>
        <DescriptionListTerm>Bridge</DescriptionListTerm>
        <DescriptionListDescription>br-ex</DescriptionListDescription>
      </DescriptionListGroup>
      <DescriptionListGroup>
        <DescriptionListTerm>Uplink</DescriptionListTerm>
        <DescriptionListDescription>VLAN 100 on ens5, bond mode {bondMode}</DescriptionListDescription>
      </DescriptionListGroup>
      <DescriptionListGroup>
        <DescriptionListTerm>MTU</DescriptionListTerm>
        <DescriptionListDescription>1500</DescriptionListDescription>
      </DescriptionListGroup>
    </DescriptionList>
  );
}

export default function NodeNetworkConfigurationWizard({
  activeStep,
  physicalNetworkName,
  onActiveStepChange,
  onPhysicalNetworkNameChange,
  onClose,
  onCreate,
  variant = "page",
}: {
  activeStep: number;
  physicalNetworkName: string;
  onActiveStepChange: (step: number) => void;
  onPhysicalNetworkNameChange: (value: string) => void;
  onClose: () => void;
  onCreate: () => void;
  isCreating?: boolean;
  variant?: "page" | "overlay" | "drawer";
}) {
  const [bondMode, setBondMode] = useState("active-backup");
  const wizard = (
    <Wizard
      className={
        variant === "page"
          ? "ocs-nnc-wizard-page"
          : variant === "drawer"
            ? "ocs-nnc-wizard-drawer"
            : undefined
      }
      footer={<NncWizardFooter />}
      startIndex={activeStep + 1}
      onStepChange={(_event, currentStep) => {
        const index = NNC_WIZARD_STEPS.findIndex((step) => step.id === currentStep.id);
        if (index >= 0) onActiveStepChange(index);
      }}
      onSave={onCreate}
      onClose={onClose}
      header={<WizardHeader title="Node network configuration" onClose={onClose} />}
      shouldFocusContent
    >
      <WizardStep id="network-identity" name="Network identity">
        <NetworkIdentityStepContent
          physicalNetworkName={physicalNetworkName}
          onPhysicalNetworkNameChange={onPhysicalNetworkNameChange}
        />
      </WizardStep>
      <WizardStep id="nodes-configuration" name="Nodes configuration">
        <NodesConfigurationStepContent />
      </WizardStep>
      <WizardStep id="uplink-connection" name="Uplink connection">
        <UplinkConnectionStepContent
          physicalNetworkName={physicalNetworkName}
          bondMode={bondMode}
          onBondModeChange={setBondMode}
        />
      </WizardStep>
      <WizardStep id="settings" name="Settings">
        <SettingsStepContent />
      </WizardStep>
      <WizardStep id="review" name="Review and create">
        <ReviewStepContent physicalNetworkName={physicalNetworkName} bondMode={bondMode} />
      </WizardStep>
    </Wizard>
  );

  if (variant === "overlay") {
    return (
      <Modal
        className="ocs-nnc-create-modal"
        variant="large"
        isOpen
        onClose={onClose}
        aria-label="Node network configuration"
      >
        {wizard}
      </Modal>
    );
  }

  return wizard;
}
