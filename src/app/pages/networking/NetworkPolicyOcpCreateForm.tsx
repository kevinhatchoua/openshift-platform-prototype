import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import {
  Button,
  Checkbox,
  Form,
  FormGroup,
  FormHelperText,
  FormSelect,
  FormSelectOption,
  TextInput,
} from "@patternfly/react-core";
import PlusCircleIcon from "@patternfly/react-icons/dist/esm/icons/plus-circle-icon";
import TrashIcon from "@patternfly/react-icons/dist/esm/icons/trash-icon";
import NamespaceSelect from "../../components/NamespaceSelect";
import { ResourceCreatePageShell } from "../../components/prototype/ResourceCreatePageShell";
import { useToast } from "../../contexts/ToastContext";
import { DualModeCreateLayout } from "./DualModeCreateLayout";
import { NETWORKING_CRUMB } from "./networkingShared";
import { policyDetailPath, policyYaml, saveNetworkPolicy, type NetworkPolicyRecord } from "./networkPolicyCatalog";
import type { YamlSchemaField } from "./networkCreateYaml";
import { useSyncedFormYaml } from "./useSyncedFormYaml";

type LabelPair = { key: string; value: string };
type PeerKind = "pod" | "namespace" | "ipBlock";
type Protocol = "TCP" | "UDP" | "SCTP";

type RuleDraft = {
  peerKind: PeerKind;
  peer: string;
  protocol: Protocol;
  port: string;
};

type PolicyFormState = {
  name: string;
  namespace: string;
  podLabels: LabelPair[];
  denyIngress: boolean;
  denyEgress: boolean;
  ingress: RuleDraft[];
  egress: RuleDraft[];
};

const SCHEMA: YamlSchemaField[] = [
  { name: "metadata.name", type: "string", description: "Policy name." },
  { name: "metadata.namespace", type: "string", description: "Namespace." },
  { name: "spec.podSelector", type: "string", description: "Pods this policy applies to." },
  { name: "spec.policyTypes", type: "string", description: "Ingress, Egress, or both." },
  { name: "spec.ingress", type: "string", description: "Allowed ingress peers and ports." },
  { name: "spec.egress", type: "string", description: "Allowed egress peers and ports." },
];

const PEER_LABEL: Record<PeerKind, string> = {
  pod: "Pods in the same namespace",
  namespace: "Pods in a namespace",
  ipBlock: "IP block",
};

function blankRule(): RuleDraft {
  return { peerKind: "pod", peer: "", protocol: "TCP", port: "" };
}

function peerText(rule: RuleDraft): string {
  if (rule.peerKind === "ipBlock") return rule.peer.trim() ? `ipBlock ${rule.peer.trim()}` : "";
  if (rule.peerKind === "namespace") return rule.peer.trim() ? `namespace ${rule.peer.trim()}` : "";
  return rule.peer.trim() ? `pod ${rule.peer.trim()}` : "same namespace";
}

function toRecord(state: PolicyFormState): NetworkPolicyRecord {
  const labels = state.podLabels.filter((label) => label.key.trim());
  const podSelector = labels.length > 0 ? labels.map((label) => `${label.key.trim()}=${label.value.trim()}`).join(", ") : "all pods";
  const rules: NetworkPolicyRecord["rules"] = [];
  const policyTypes: ("Ingress" | "Egress")[] = [];

  if (state.denyIngress || state.ingress.length > 0) policyTypes.push("Ingress");
  if (state.denyEgress || state.egress.length > 0) policyTypes.push("Egress");
  if (policyTypes.length === 0) policyTypes.push("Ingress");

  if (state.denyIngress) {
    rules.push({ direction: "Ingress", peer: "no peers", ports: "all", effect: "Deny" });
  } else {
    for (const rule of state.ingress) {
      const peer = peerText(rule);
      if (!peer) continue;
      rules.push({
        direction: "Ingress",
        peer,
        ports: rule.port.trim() ? `${rule.protocol}/${rule.port.trim()}` : "all",
        effect: "Allow",
      });
    }
  }

  if (state.denyEgress) {
    rules.push({ direction: "Egress", peer: "no peers", ports: "all", effect: "Deny" });
  } else {
    for (const rule of state.egress) {
      const peer = peerText(rule);
      if (!peer) continue;
      rules.push({
        direction: "Egress",
        peer,
        ports: rule.port.trim() ? `${rule.protocol}/${rule.port.trim()}` : "all",
        effect: "Allow",
      });
    }
  }

  const name = state.name.trim();
  const namespace = state.namespace.trim() || "default";
  return {
    id: `np:${namespace}:${name}`,
    name,
    namespace,
    kind: "NetworkPolicy",
    podSelector,
    matchExpressions: [],
    policyTypes,
    affectedPods: 0,
    nads: [],
    conditions: [
      {
        type: "Accepted",
        status: "True",
        reason: "Created",
        message: "Saved in this prototype session.",
      },
    ],
    rules,
    trafficMbps: 0,
    source: "Manual",
    chain: [],
  };
}

function LabelRows({
  labels,
  onChange,
}: {
  labels: LabelPair[];
  onChange: (next: LabelPair[]) => void;
}) {
  return (
    <FormGroup label="Pod selector" fieldId="np-pod-selector">
      <FormHelperText>
        Select pods by label. Leave this empty to apply the policy to every pod in the namespace.
      </FormHelperText>
      {labels.map((label, index) => (
        <div key={`pod-label-${index}`} className="pf-v6-u-mt-sm pf-v6-l-flex pf-m-gap-sm">
          <TextInput
            aria-label={`Pod selector ${index + 1} key`}
            placeholder="Key"
            value={label.key}
            onChange={(_event, value) => {
              const next = [...labels];
              next[index] = { ...label, key: value };
              onChange(next);
            }}
          />
          <TextInput
            aria-label={`Pod selector ${index + 1} value`}
            placeholder="Value"
            value={label.value}
            onChange={(_event, value) => {
              const next = [...labels];
              next[index] = { ...label, value };
              onChange(next);
            }}
          />
          <Button variant="plain" aria-label={`Remove pod selector ${index + 1}`} onClick={() => onChange(labels.filter((_, row) => row !== index))}>
            <TrashIcon />
          </Button>
        </div>
      ))}
      <Button variant="link" icon={<PlusCircleIcon />} onClick={() => onChange([...labels, { key: "", value: "" }])}>
        Add pod selector
      </Button>
    </FormGroup>
  );
}

function RuleRows({
  direction,
  rules,
  onChange,
}: {
  direction: "Ingress" | "Egress";
  rules: RuleDraft[];
  onChange: (next: RuleDraft[]) => void;
}) {
  const allowLabel = direction === "Ingress" ? "Allow traffic from" : "Allow traffic to";
  return (
    <>
      {rules.map((rule, index) => (
        <div key={`${direction}-${index}`} className="pf-v6-u-mt-md">
          <FormGroup label={allowLabel} fieldId={`${direction}-peer-${index}`}>
            <FormSelect
              id={`${direction}-peer-kind-${index}`}
              aria-label={`${direction} rule ${index + 1} peer type`}
              value={rule.peerKind}
              onChange={(_event, value) => {
                const next = [...rules];
                next[index] = { ...rule, peerKind: value as PeerKind };
                onChange(next);
              }}
            >
              {(Object.keys(PEER_LABEL) as PeerKind[]).map((kind) => (
                <FormSelectOption key={kind} value={kind} label={PEER_LABEL[kind]} />
              ))}
            </FormSelect>
            <TextInput
              className="pf-v6-u-mt-sm"
              id={`${direction}-peer-${index}`}
              aria-label={`${direction} rule ${index + 1} selector`}
              placeholder={rule.peerKind === "ipBlock" ? "10.0.0.0/24" : "app=frontend"}
              value={rule.peer}
              onChange={(_event, value) => {
                const next = [...rules];
                next[index] = { ...rule, peer: value };
                onChange(next);
              }}
            />
          </FormGroup>
          <div className="pf-v6-u-mt-sm pf-v6-l-flex pf-m-gap-sm pf-m-align-items-flex-end">
            <FormGroup label="Protocol" fieldId={`${direction}-protocol-${index}`}>
              <FormSelect
                id={`${direction}-protocol-${index}`}
                value={rule.protocol}
                onChange={(_event, value) => {
                  const next = [...rules];
                  next[index] = { ...rule, protocol: value as Protocol };
                  onChange(next);
                }}
              >
                <FormSelectOption value="TCP" label="TCP" />
                <FormSelectOption value="UDP" label="UDP" />
                <FormSelectOption value="SCTP" label="SCTP" />
              </FormSelect>
            </FormGroup>
            <FormGroup label="Port" fieldId={`${direction}-port-${index}`}>
              <TextInput
                id={`${direction}-port-${index}`}
                placeholder="All ports"
                value={rule.port}
                onChange={(_event, value) => {
                  const next = [...rules];
                  next[index] = { ...rule, port: value };
                  onChange(next);
                }}
              />
            </FormGroup>
            <Button variant="plain" aria-label={`Remove ${direction} rule ${index + 1}`} onClick={() => onChange(rules.filter((_, row) => row !== index))}>
              <TrashIcon />
            </Button>
          </div>
        </div>
      ))}
      <Button variant="link" icon={<PlusCircleIcon />} onClick={() => onChange([...rules, blankRule()])}>
        Add {direction === "Ingress" ? "ingress" : "egress"} rule
      </Button>
    </>
  );
}

export default function NetworkPolicyOcpCreateForm() {
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const initialState = useMemo<PolicyFormState>(
    () => ({
      name: "",
      namespace: "default",
      podLabels: [],
      denyIngress: false,
      denyEgress: false,
      ingress: [],
      egress: [],
    }),
    []
  );
  const sync = useSyncedFormYaml(
    {
      toYaml: (state) => policyYaml(toRecord({ ...state, name: state.name || "example" })),
      fromYaml: () => ({ partial: null, error: null, hasUnmappedContent: true }),
      schemaTitle: "NetworkPolicy",
      schemaFields: SCHEMA,
    },
    initialState
  );
  const state = sync.formState;
  const [nameTouched, setNameTouched] = useState(false);
  const nameMissing = state.name.trim().length === 0;

  return (
    <ResourceCreatePageShell
      breadcrumbs={[
        { label: "Home", path: "/" },
        NETWORKING_CRUMB,
        { label: "NetworkPolicies", path: "/networking/networkpolicies" },
        { label: "Create NetworkPolicy" },
      ]}
      title="Create NetworkPolicy"
      description="Control which pods can talk to the selected pods. The same fields are available in YAML."
      listPath="/networking/networkpolicies"
      canCreate={sync.canSubmit && !nameMissing}
      onCreate={() => {
        const policy = toRecord(state);
        saveNetworkPolicy(policy);
        pushToast({
          variant: "success",
          title: `Created NetworkPolicy ${policy.name}.`,
          href: policyDetailPath(policy),
        });
        navigate("/networking/networkpolicies");
      }}
    >
      <Form>
        <DualModeCreateLayout
          viewMode={sync.viewMode}
          onViewModeChange={sync.setViewMode}
          yamlText={sync.yamlText}
          onYamlChange={sync.handleYamlChange}
          yamlError={sync.yamlError}
          hasUnmappedContent={sync.hasUnmappedContent}
          schemaTitle={sync.schemaTitle}
          schemaFields={sync.schemaFields}
        >
          <FormGroup label="Name" isRequired fieldId="np-name">
            <TextInput
              id="np-name"
              value={state.name}
              validated={nameTouched && nameMissing ? "error" : "default"}
              onBlur={() => setNameTouched(true)}
              onChange={(_event, value) => sync.patchFormState({ name: value })}
            />
            <FormHelperText>A unique name for the NetworkPolicy in the namespace.</FormHelperText>
          </FormGroup>
          <NamespaceSelect
            id="np-namespace"
            value={state.namespace}
            onChange={(namespace) => sync.patchFormState({ namespace })}
          />
          <LabelRows labels={state.podLabels} onChange={(podLabels) => sync.patchFormState({ podLabels })} />
          <FormGroup label="Ingress" fieldId="np-ingress">
            <Checkbox
              id="np-deny-ingress"
              label="Deny all ingress traffic"
              isChecked={state.denyIngress}
              onChange={(_event, denyIngress) => sync.patchFormState({ denyIngress })}
            />
            <FormHelperText>
              {state.denyIngress
                ? "Selected pods accept no ingress traffic."
                : "Add an allow rule, or deny all ingress. With no allow rules, ingress is denied once this policy is applied."}
            </FormHelperText>
            {state.denyIngress ? null : (
              <RuleRows direction="Ingress" rules={state.ingress} onChange={(ingress) => sync.patchFormState({ ingress })} />
            )}
          </FormGroup>
          <FormGroup label="Egress" fieldId="np-egress">
            <Checkbox
              id="np-deny-egress"
              label="Deny all egress traffic"
              isChecked={state.denyEgress}
              onChange={(_event, denyEgress) => sync.patchFormState({ denyEgress })}
            />
            {state.denyEgress ? null : (
              <RuleRows direction="Egress" rules={state.egress} onChange={(egress) => sync.patchFormState({ egress })} />
            )}
          </FormGroup>
        </DualModeCreateLayout>
      </Form>
    </ResourceCreatePageShell>
  );
}
