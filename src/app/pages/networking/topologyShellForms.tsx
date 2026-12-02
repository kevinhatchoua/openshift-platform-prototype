import { useState } from "react";
import { Link } from "react-router";
import {
  Button,
  Checkbox,
  Content,
  Flex,
  Form,
  FormGroup,
  FormHelperText,
  MenuToggle,
  Select,
  SelectList,
  SelectOption,
  TextInput,
} from "@patternfly/react-core";
import { addPrototypeListItem, prototypeDetailPath } from "../../lib/prototypeListStore";
import { useToast } from "../../contexts/ToastContext";
import { DualModeCreateLayout } from "./DualModeCreateLayout";
import {
  ROUTE_YAML_SCHEMA,
  SERVICE_YAML_SCHEMA,
  generateRouteName,
  generateServiceName,
  routeFormToYaml,
  routeYamlToForm,
  serviceFormToYaml,
  serviceYamlToForm,
  type RouteFormState,
  type ServiceFormState,
} from "./consoleResourceCreateYaml";
import { useSyncedFormYaml } from "./useSyncedFormYaml";
import type { TopologyEditorSession } from "./topologyEditor";

const SERVICE_TYPES = ["ClusterIP", "NodePort", "LoadBalancer"];
const ROUTE_SERVICES = ["kubernetes", "openshift"];

function ShellActions({
  submitLabel,
  canSubmit,
  onSubmit,
  onCancel,
}: {
  submitLabel: string;
  canSubmit: boolean;
  onSubmit: () => void;
  onCancel: () => void;
}) {
  return (
    <Flex gap={{ default: "gapMd" }} className="pf-v6-u-mt-lg">
      <Button variant="primary" isDisabled={!canSubmit} onClick={onSubmit}>
        {submitLabel}
      </Button>
      <Button variant="link" onClick={onCancel}>
        Cancel
      </Button>
    </Flex>
  );
}

export function TopologyServiceForm({
  session,
  onCancel,
  onDone,
}: {
  session: TopologyEditorSession;
  onCancel: () => void;
  onDone: () => void;
}) {
  const { pushToast } = useToast();
  const [typeOpen, setTypeOpen] = useState(false);
  const sync = useSyncedFormYaml(
    {
      toYaml: serviceFormToYaml,
      fromYaml: serviceYamlToForm,
      schemaTitle: "Service",
      schemaFields: SERVICE_YAML_SCHEMA,
    },
    {
      name: session.initialName || generateServiceName(),
      namespace: session.initialNamespace || "default",
      type: "ClusterIP",
      port: "8080",
      targetPort: "8080",
      selector: "app=",
    }
  );
  const canSubmit = sync.canSubmit && sync.formState.name.trim().length > 0;
  const submit = () => {
    if (!canSubmit) return;
    const state: ServiceFormState = sync.formState;
    if (session.mode === "create") {
      addPrototypeListItem("services", {
        name: state.name,
        namespace: state.namespace,
        fields: { type: state.type, port: state.port, targetPort: state.targetPort },
      });
    }
    pushToast({
      variant: "success",
      title:
        session.mode === "edit"
          ? `Updated Service ${state.name}.`
          : `Created Service ${state.name}.`,
      href: prototypeDetailPath("services", state.namespace, state.name),
    });
    onDone();
  };

  return (
    <>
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
        <Content component="p">
          The console Service form, inside the topology modal. Saving stays on this page.
        </Content>
        <Form className="pf-v6-u-mt-md">
          <FormGroup label="Name" isRequired fieldId="topo-svc-name">
            <TextInput
              id="topo-svc-name"
              value={sync.formState.name}
              onChange={(_event, value) => sync.patchFormState({ name: value })}
            />
          </FormGroup>
          <FormGroup label="Namespace" isRequired fieldId="topo-svc-ns">
            <TextInput
              id="topo-svc-ns"
              value={sync.formState.namespace}
              onChange={(_event, value) => sync.patchFormState({ namespace: value })}
            />
          </FormGroup>
          <FormGroup label="Type" fieldId="topo-svc-type">
            <Select
              isOpen={typeOpen}
              selected={sync.formState.type}
              onSelect={(_event, value) => {
                sync.patchFormState({ type: String(value) });
                setTypeOpen(false);
              }}
              onOpenChange={setTypeOpen}
              toggle={(ref) => (
                <MenuToggle ref={ref} onClick={() => setTypeOpen((open) => !open)} isExpanded={typeOpen}>
                  {sync.formState.type}
                </MenuToggle>
              )}
            >
              <SelectList>
                {SERVICE_TYPES.map((type) => (
                  <SelectOption key={type} value={type}>
                    {type}
                  </SelectOption>
                ))}
              </SelectList>
            </Select>
          </FormGroup>
          <FormGroup label="Port" fieldId="topo-svc-port">
            <TextInput
              id="topo-svc-port"
              value={sync.formState.port}
              onChange={(_event, value) => sync.patchFormState({ port: value })}
            />
          </FormGroup>
          <FormGroup label="Target port" fieldId="topo-svc-target">
            <TextInput
              id="topo-svc-target"
              value={sync.formState.targetPort}
              onChange={(_event, value) => sync.patchFormState({ targetPort: value })}
            />
          </FormGroup>
          <FormGroup label="Selector" fieldId="topo-svc-selector">
            <TextInput
              id="topo-svc-selector"
              value={sync.formState.selector}
              onChange={(_event, value) => sync.patchFormState({ selector: value })}
            />
          </FormGroup>
        </Form>
      </DualModeCreateLayout>
      <ShellActions
        submitLabel={session.mode === "edit" ? "Save" : "Create"}
        canSubmit={canSubmit}
        onSubmit={submit}
        onCancel={onCancel}
      />
    </>
  );
}

export function TopologyRouteForm({
  session,
  onCancel,
  onDone,
}: {
  session: TopologyEditorSession;
  onCancel: () => void;
  onDone: () => void;
}) {
  const { pushToast } = useToast();
  const [serviceOpen, setServiceOpen] = useState(false);
  const sync = useSyncedFormYaml(
    {
      toYaml: routeFormToYaml,
      fromYaml: routeYamlToForm,
      schemaTitle: "Route",
      schemaFields: ROUTE_YAML_SCHEMA,
    },
    {
      name: session.initialName || generateRouteName(),
      namespace: session.initialNamespace || "default",
      host: "",
      path: "/",
      serviceName: session.mode === "edit" ? "kubernetes" : "",
      weight: "100",
      secureRoute: false,
    } satisfies RouteFormState
  );
  const canSubmit =
    sync.canSubmit && sync.formState.name.trim().length > 0 && sync.formState.serviceName.trim().length > 0;
  const submit = () => {
    if (!canSubmit) return;
    const state = sync.formState;
    if (session.mode === "create") {
      addPrototypeListItem("routes", {
        name: state.name,
        namespace: state.namespace,
        fields: { host: state.host, serviceName: state.serviceName, path: state.path },
      });
    }
    pushToast({
      variant: "success",
      title: session.mode === "edit" ? `Updated Route ${state.name}.` : `Created Route ${state.name}.`,
      href: prototypeDetailPath("routes", state.namespace, state.name),
    });
    onDone();
  };

  return (
    <>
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
        <Content component="p">The console Route form, inside the same modal as Service. The host can stay empty.</Content>
        <Form className="pf-v6-u-mt-md">
          <FormGroup label="Name" isRequired fieldId="topo-route-name">
            <TextInput
              id="topo-route-name"
              value={sync.formState.name}
              onChange={(_event, value) => sync.patchFormState({ name: value })}
            />
          </FormGroup>
          <FormGroup label="Namespace" isRequired fieldId="topo-route-ns">
            <TextInput
              id="topo-route-ns"
              value={sync.formState.namespace}
              onChange={(_event, value) => sync.patchFormState({ namespace: value })}
            />
          </FormGroup>
          <FormGroup label="Hostname" fieldId="topo-route-host">
            <TextInput
              id="topo-route-host"
              value={sync.formState.host}
              onChange={(_event, value) => sync.patchFormState({ host: value })}
            />
            <FormHelperText>Optional. An empty hostname uses the route name.</FormHelperText>
          </FormGroup>
          <FormGroup label="Path" fieldId="topo-route-path">
            <TextInput
              id="topo-route-path"
              value={sync.formState.path}
              onChange={(_event, value) => sync.patchFormState({ path: value })}
            />
          </FormGroup>
          <FormGroup label="Service" isRequired fieldId="topo-route-svc">
            <Select
              isOpen={serviceOpen}
              selected={sync.formState.serviceName}
              onSelect={(_event, value) => {
                sync.patchFormState({ serviceName: String(value) });
                setServiceOpen(false);
              }}
              onOpenChange={setServiceOpen}
              toggle={(ref) => (
                <MenuToggle ref={ref} onClick={() => setServiceOpen((open) => !open)} isExpanded={serviceOpen}>
                  {sync.formState.serviceName || "Select a service"}
                </MenuToggle>
              )}
            >
              <SelectList>
                {ROUTE_SERVICES.map((name) => (
                  <SelectOption key={name} value={name}>
                    {name}
                  </SelectOption>
                ))}
              </SelectList>
            </Select>
          </FormGroup>
          <FormGroup label="Weight" fieldId="topo-route-weight">
            <TextInput
              id="topo-route-weight"
              value={sync.formState.weight}
              onChange={(_event, value) => sync.patchFormState({ weight: value })}
            />
          </FormGroup>
          <Checkbox
            id="topo-route-secure"
            label="Secure route"
            isChecked={sync.formState.secureRoute}
            onChange={(_event, checked) => sync.patchFormState({ secureRoute: checked })}
          />
        </Form>
      </DualModeCreateLayout>
      <ShellActions
        submitLabel={session.mode === "edit" ? "Save" : "Create"}
        canSubmit={canSubmit}
        onSubmit={submit}
        onCancel={onCancel}
      />
    </>
  );
}

export function policyEditorPath(kind: "network-policy" | "multi-network-policy"): string {
  const query = kind === "multi-network-policy" ? "multinetworkpolicy" : "networkpolicy";
  return `/networking/networkpolicies/create?kind=${query}`;
}

export function OpenFullPolicyEditor({ kind }: { kind: "network-policy" | "multi-network-policy" }) {
  return (
    <Button variant="link" component={(props) => <Link {...props} to={policyEditorPath(kind)} />}>
      Open full editor
    </Button>
  );
}
