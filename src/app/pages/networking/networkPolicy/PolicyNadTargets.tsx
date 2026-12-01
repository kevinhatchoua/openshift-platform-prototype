import { DescriptionListDescription, DescriptionListGroup, DescriptionListTerm } from "@patternfly/react-core";
import { Link } from "react-router";
import type { PolicyNadTargetsProps } from "./types";

const POLICY_FOR_KEY = "k8s.v1.cni.cncf.io/policy-for";

function policyForValue(nads: PolicyNadTargetsProps["nads"]): string {
  return nads.map((nad) => `${nad.namespace}/${nad.name}`).join(",");
}

export function PolicyNadTargets({ kind, nads, showPolicyForAnnotation = true }: PolicyNadTargetsProps) {
  if (kind !== "MultiNetworkPolicy") {
    return (
      <DescriptionListGroup>
        <DescriptionListTerm>Network</DescriptionListTerm>
        <DescriptionListDescription>Primary cluster network</DescriptionListDescription>
      </DescriptionListGroup>
    );
  }

  return (
    <>
      <DescriptionListGroup>
        <DescriptionListTerm>Target networks (NAD)</DescriptionListTerm>
        <DescriptionListDescription>
          {nads.length === 0
            ? "No NAD annotation. Add k8s.v1.cni.cncf.io/policy-for on the MultiNetworkPolicy."
            : nads.map((nad) => (
                <div key={`${nad.namespace}/${nad.name}`}>
                  <Link
                    to={`/networking/networkattachmentdefinitions/${encodeURIComponent(nad.namespace)}/${encodeURIComponent(nad.name)}`}
                  >
                    {nad.namespace}/{nad.name}
                  </Link>
                </div>
              ))}
        </DescriptionListDescription>
      </DescriptionListGroup>
      {showPolicyForAnnotation ? (
        <DescriptionListGroup>
          <DescriptionListTerm>Annotation</DescriptionListTerm>
          <DescriptionListDescription>
            <code>
              {POLICY_FOR_KEY}: {nads.length === 0 ? "(not set)" : policyForValue(nads)}
            </code>
          </DescriptionListDescription>
        </DescriptionListGroup>
      ) : null}
    </>
  );
}