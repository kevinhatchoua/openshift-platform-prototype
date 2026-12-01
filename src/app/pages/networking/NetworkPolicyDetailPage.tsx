import { Link, useNavigate, useParams } from "react-router";
import {
  Alert,
  AlertActionLink,
  Content,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  DropdownItem,
  Label,
} from "@patternfly/react-core";
import { useToast } from "../../contexts/ToastContext";
import NetworkResourceDetailShell, { DetailMetadataSection } from "./NetworkResourceDetailShell";
import { MetadataGrid, NamespaceValue, YamlPanel } from "./networkingDetailFields";
import {
  PolicyConditionsTable,
  PolicyNadTargets,
  PolicyRulesTable,
  rowsFromRecord,
} from "./networkPolicy";
import {
  alignPolicyMtu,
  cloneNetworkPolicy,
  findNetworkPolicy,
  policyDetailPath,
  policyEditPath,
  policyYaml,
  useNetworkPolicies,
} from "./networkPolicyCatalog";

export default function NetworkPolicyDetailPage() {
  const { namespace = "default", name = "" } = useParams();
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const decodedNs = decodeURIComponent(namespace);
  const decodedName = decodeURIComponent(name);
  useNetworkPolicies();
  const policy = findNetworkPolicy(decodedNs, decodedName);

  if (!policy) {
    return (
      <div className="ocs-app-page-outer">
        <Content component="p">No policy named {decodedName} in {decodedNs}.</Content>
        <Link to="/networking/networkpolicies">Back to NetworkPolicies</Link>
      </div>
    );
  }

  const detailPath = policyDetailPath(policy);

  return (
    <NetworkResourceDetailShell
      kindAbbr={policy.kind === "NetworkPolicy" ? "NP" : "MNP"}
      kindLabel={policy.kind}
      listTitle="NetworkPolicies"
      listPath="/networking/networkpolicies"
      detailCrumbLabel={`${policy.kind} details`}
      name={policy.name}
      detailPath={detailPath}
      headerExtra={
        <Link className="pf-v6-c-button pf-m-primary" to={policyEditPath(policy)}>
          Edit policy
        </Link>
      }
      menuItems={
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
      }
      tabs={[
        {
          eventKey: "details",
          title: "Details",
          content: (
            <>
              {policy.mismatch ? (
                <Alert
                  variant="danger"
                  isInline
                  title={policy.mismatch.title}
                  className="pf-v6-u-mb-md"
                  actionLinks={
                    <AlertActionLink
                      onClick={() => {
                        const nad = policy.nads[0];
                        const expected = policy.mismatch?.expected ?? "1500";
                        alignPolicyMtu(policy);
                        pushToast({
                          variant: "success",
                          title: nad
                            ? `Set MTU on ${nad.namespace}/${nad.name} to ${expected}.`
                            : `Set MTU to ${expected}.`,
                        });
                      }}
                    >
                      Set MTU to {policy.mismatch.expected}
                    </AlertActionLink>
                  }
                >
                  <Content component="p">
                    {policy.mismatch.object} ({policy.mismatch.layer}). Expected {policy.mismatch.expected}. Actual{" "}
                    {policy.mismatch.actual}.
                  </Content>
                </Alert>
              ) : null}
              <DetailMetadataSection title={`${policy.kind} details`}>
                <MetadataGrid
                  left={
                    <>
                      <DescriptionListGroup>
                        <DescriptionListTerm>Name</DescriptionListTerm>
                        <DescriptionListDescription>{policy.name}</DescriptionListDescription>
                      </DescriptionListGroup>
                      <DescriptionListGroup>
                        <DescriptionListTerm>Namespace</DescriptionListTerm>
                        <DescriptionListDescription>
                          <NamespaceValue namespace={policy.namespace} />
                        </DescriptionListDescription>
                      </DescriptionListGroup>
                      <DescriptionListGroup>
                        <DescriptionListTerm>Pod selector</DescriptionListTerm>
                        <DescriptionListDescription>{policy.podSelector}</DescriptionListDescription>
                      </DescriptionListGroup>
                      <DescriptionListGroup>
                        <DescriptionListTerm>matchExpressions</DescriptionListTerm>
                        <DescriptionListDescription>
                          {policy.matchExpressions.length === 0
                            ? "None (matchLabels only)"
                            : rowsFromRecord(policy.matchExpressions)
                                .map((expression) =>
                                  expression.values
                                    ? `${expression.key} ${expression.operator} ${expression.values}`
                                    : `${expression.key} ${expression.operator}`
                                )
                                .join("; ")}
                        </DescriptionListDescription>
                      </DescriptionListGroup>
                      <DescriptionListGroup>
                        <DescriptionListTerm>Affected pods</DescriptionListTerm>
                        <DescriptionListDescription>{policy.affectedPods}</DescriptionListDescription>
                      </DescriptionListGroup>
                    </>
                  }
                  right={
                    <>
                      <DescriptionListGroup>
                        <DescriptionListTerm>Source</DescriptionListTerm>
                        <DescriptionListDescription>
                          <Label color={policy.source === "NSX-T migration" ? "blue" : "grey"} isCompact>
                            {policy.source}
                          </Label>
                        </DescriptionListDescription>
                      </DescriptionListGroup>
                      <DescriptionListGroup>
                        <DescriptionListTerm>Policy types</DescriptionListTerm>
                        <DescriptionListDescription>{policy.policyTypes.join(", ")}</DescriptionListDescription>
                      </DescriptionListGroup>
                      <PolicyNadTargets kind={policy.kind} nads={policy.nads} showPolicyForAnnotation />
                    </>
                  }
                />
              </DetailMetadataSection>
              <DetailMetadataSection title="Rules">
                <PolicyRulesTable rules={policy.rules} />
              </DetailMetadataSection>
              <DetailMetadataSection title="Conditions">
                <PolicyConditionsTable conditions={policy.conditions} />
              </DetailMetadataSection>
              <DetailMetadataSection title="Path">
                <Content component="p">
                  {policy.chain.length > 0
                    ? policy.chain.join(" → ")
                    : "This policy is not placed on a network configuration path yet."}
                </Content>
              </DetailMetadataSection>
            </>
          ),
        },
        { eventKey: "yaml", title: "YAML", content: <YamlPanel yaml={policyYaml(policy)} /> },
      ]}
    />
  );
}
