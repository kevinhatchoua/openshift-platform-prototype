import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import {
  Content,
  Dropdown,
  DropdownItem,
  DropdownList,
  Flex,
  Label,
  MenuToggle,
  Tab,
  Tabs,
  TabTitleText,
} from "@patternfly/react-core";
import EllipsisVIcon from "@patternfly/react-icons/dist/esm/icons/ellipsis-v-icon";
import { Tbody, Td, Th, Thead, Tr } from "@patternfly/react-table";
import { Link } from "react-router";
import { OcsPrototypeListTable } from "../../components/dataView/OcsPrototypeListTable";
import { usePrototypeDemo } from "../../contexts/PrototypeDemoContext";
import { useToast } from "../../contexts/ToastContext";
import {
  cloneNetworkPolicy,
  deleteNetworkPolicy,
  POLICY_TEMPLATES,
  policyCreatePath,
  policyDetailPath,
  policyEditPath,
  isSeedNetworkPolicy,
  useNetworkPolicies,
  type NetworkPolicyRecord,
  type PolicyKind,
} from "./networkPolicyCatalog";
import { PolicyPodImpact } from "./networkPolicy";
import { NetworkingEmptyState, NetworkingPageShell } from "./networkingShared";

function PolicyActions({ policy }: { policy: NetworkPolicyRecord }) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { pushToast } = useToast();

  return (
    <Dropdown
      isOpen={open}
      onOpenChange={setOpen}
      onSelect={() => setOpen(false)}
      popperProps={{ position: "right" }}
      toggle={(toggleRef) => (
        <MenuToggle
          ref={toggleRef}
          variant="plain"
          aria-label={`Actions for ${policy.name}`}
          onClick={() => setOpen((current) => !current)}
        >
          <EllipsisVIcon />
        </MenuToggle>
      )}
    >
      <DropdownList>
        <DropdownItem itemId="edit" onClick={() => navigate(policyEditPath(policy))}>
          Edit policy
        </DropdownItem>
        <DropdownItem
          itemId="clone"
          onClick={() => {
            const clone = cloneNetworkPolicy(policy);
            pushToast({
              variant: "success",
              title: `Cloned ${policy.name} as ${clone.name}.`,
              href: policyDetailPath(clone),
            });
            navigate(policyDetailPath(clone));
          }}
        >
          Clone
        </DropdownItem>
        <DropdownItem
          itemId="delete"
          isDanger
          onClick={() => {
            deleteNetworkPolicy(policy.id);
            pushToast({ variant: "info", title: `Deleted ${policy.name} from this prototype session.` });
          }}
        >
          Delete
        </DropdownItem>
      </DropdownList>
    </Dropdown>
  );
}

function PolicyTable({ policies }: { policies: NetworkPolicyRecord[] }) {
  if (policies.length === 0) {
    return (
      <Content component="p" className="pf-v6-u-color-200">
        No policies on this tab. Create one or switch tabs.
      </Content>
    );
  }

  return (
    <OcsPrototypeListTable ariaLabel="Network policies">
      <Thead>
        <Tr>
          <Th>Name</Th>
          <Th>Namespace</Th>
          <Th>Pod selector</Th>
          <Th>Policy types</Th>
          <Th>Affected pods</Th>
          <Th>Networks</Th>
          <Th>Source</Th>
          <Th aria-label="Actions" />
        </Tr>
      </Thead>
      <Tbody>
        {policies.map((policy) => (
          <Tr key={policy.id}>
            <Td dataLabel="Name">
              <Link to={policyDetailPath(policy)}>{policy.name}</Link>
              {policy.mismatch ? (
                <Label color="red" isCompact className="pf-v6-u-ml-sm">
                  Needs attention
                </Label>
              ) : null}
            </Td>
            <Td dataLabel="Namespace">{policy.namespace}</Td>
            <Td dataLabel="Pod selector">{policy.podSelector}</Td>
            <Td dataLabel="Policy types">{policy.policyTypes.join(", ")}</Td>
            <Td dataLabel="Affected pods">
              <PolicyPodImpact
                affectedPods={policy.affectedPods}
                conditions={policy.conditions}
                trafficMbps={policy.trafficMbps}
              />
            </Td>
            <Td dataLabel="Networks">
              {policy.nads.length > 0 ? policy.nads.map((nad) => nad.name).join(", ") : "Primary"}
            </Td>
            <Td dataLabel="Source">{policy.source}</Td>
            <Td isActionCell>
              <PolicyActions policy={policy} />
            </Td>
          </Tr>
        ))}
      </Tbody>
    </OcsPrototypeListTable>
  );
}

export default function NetworkPoliciesPage() {
  const { networkingRelease } = usePrototypeDemo();
  const policies = useNetworkPolicies();
  const [activeTab, setActiveTab] = useState<PolicyKind>("NetworkPolicy");
  const visible = useMemo(
    () => policies.filter((policy) => policy.kind === activeTab),
    [policies, activeTab]
  );
  const activeKind: PolicyKind = activeTab;
  const templateOptions = POLICY_TEMPLATES.filter((template) => template.policy.kind === activeKind);

  if (networkingRelease !== "5.2") {
    const sessionPolicies = visible.filter((policy) => !isSeedNetworkPolicy(policy.id));
    const emptyLabel = activeTab === "NetworkPolicy" ? "NetworkPolicy" : "MultiNetworkPolicy";
    return (
      <NetworkingPageShell
        title="NetworkPolicies"
        path="/networking/networkpolicies"
        createLabel={activeTab === "NetworkPolicy" ? "Create NetworkPolicy" : "Create MultiNetworkPolicy"}
        createTo={policyCreatePath({ kind: activeKind })}
        extraHeader={
          <Tabs
            activeKey={activeTab}
            onSelect={(_event, key) => setActiveTab(key as PolicyKind)}
            aria-label="Network policy types"
          >
            <Tab eventKey="NetworkPolicy" title={<TabTitleText>NetworkPolicies</TabTitleText>} />
            <Tab eventKey="MultiNetworkPolicy" title={<TabTitleText>MultiNetworkPolicies</TabTitleText>} />
          </Tabs>
        }
      >
        {sessionPolicies.length === 0 ? (
          <NetworkingEmptyState
            title={`No ${emptyLabel} found`}
            description={`Click Create ${emptyLabel} to create your first ${emptyLabel}`}
            createLabel={`Create ${emptyLabel}`}
            createTo={policyCreatePath({ kind: activeKind })}
            learnMoreHref="https://docs.openshift.com/container-platform/latest/networking/network_policy/about-network-policy.html"
            learnMoreLabel={`Learn more about ${emptyLabel}`}
          />
        ) : (
          <PolicyTable policies={sessionPolicies} />
        )}
      </NetworkingPageShell>
    );
  }

  return (
    <NetworkingPageShell
      title="NetworkPolicies"
      path="/networking/networkpolicies"
      createLabel={activeTab === "NetworkPolicy" ? "Create NetworkPolicy" : "Create MultiNetworkPolicy"}
      createTo={policyCreatePath({ kind: activeKind })}
      extraHeader={
        <Flex direction={{ default: "column" }} gap={{ default: "gapMd" }}>
          <Content component="p" className="pf-v6-u-color-200">
            Manage primary-network policies and secondary-network policies in one place. MultiNetworkPolicies
            translated from NSX-T stay editable after migration.
          </Content>
          {templateOptions.length > 0 ? (
            <Content component="p" className="pf-v6-u-color-200">
              YAML templates:{" "}
              {templateOptions.map((template, index) => (
                <span key={template.id}>
                  {index > 0 ? " · " : null}
                  <Link to={policyCreatePath({ kind: activeKind, templateId: template.id })}>
                    {template.label}
                  </Link>
                </span>
              ))}
            </Content>
          ) : null}
          <Tabs
            activeKey={activeTab}
            onSelect={(_event, key) => setActiveTab(key as PolicyKind)}
            aria-label="Network policy types"
          >
            <Tab eventKey="NetworkPolicy" title={<TabTitleText>NetworkPolicies</TabTitleText>} />
            <Tab eventKey="MultiNetworkPolicy" title={<TabTitleText>MultiNetworkPolicies</TabTitleText>} />
          </Tabs>
        </Flex>
      }
    >
      <PolicyTable policies={visible} />
    </NetworkingPageShell>
  );
}
