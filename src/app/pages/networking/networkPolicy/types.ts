import type { NetworkPolicyRecord, PolicyCondition, PolicyRule } from "../networkPolicyCatalog";

/** Props boundary for forklift-console-plugin reuse (HPUX-2230). */
export type PolicyRulesTableProps = {
  rules: PolicyRule[];
  /** Explains unified ingress/egress presentation (OCPNETUI-101). */
  ruleHint?: string;
  ariaLabel?: string;
};

export type PolicyConditionsTableProps = {
  conditions: PolicyCondition[];
  ariaLabel?: string;
  emptyMessage?: string;
};

export type PolicyNadTargetsProps = {
  kind: NetworkPolicyRecord["kind"];
  nads: NetworkPolicyRecord["nads"];
  /** When true, surfaces k8s.v1.cni.cncf.io/policy-for on detail (OCPNETUI-101). */
  showPolicyForAnnotation?: boolean;
};

export type MatchExpressionRow = {
  key: string;
  operator: string;
  values: string;
};

export type PolicyMatchExpressionsEditorProps = {
  expressions: MatchExpressionRow[];
  onChange: (next: MatchExpressionRow[]) => void;
  fieldIdPrefix?: string;
};

export type PolicyPodImpactProps = {
  affectedPods: number;
  conditions: PolicyCondition[];
  trafficMbps?: number;
};