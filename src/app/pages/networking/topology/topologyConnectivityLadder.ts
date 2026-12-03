import { PROTOTYPE_NS } from "../networkingMockData";
import { type Cnv1Card } from "./cnv1Model";
import { isSessionNetworkId } from "./topologySessionOverlay";

type ConnectivitySeed = {
  label: string;
  role: "Service" | "Route" | "NetworkPolicy" | "MultiNetworkPolicy";
  namespace: string;
  detail: string;
  labels?: Record<string, string>;
};

const CONNECTIVITY_BY_NETWORK: Record<string, ConnectivitySeed[]> = {
  default: [
    {
      label: "dns-default",
      role: "Service",
      namespace: "openshift-dns",
      detail: "Cluster DNS Service on the default pod network.",
      labels: { "app.kubernetes.io/name": "dns-default", "openshift.io/run-level": "0" },
    },
    {
      label: "console",
      role: "Route",
      namespace: "openshift-console",
      detail: "Console Route on the default ingress network.",
    },
    {
      label: "allow-frontend-to-api",
      role: "NetworkPolicy",
      namespace: "prod-frontend",
      detail: "Ingress policy for api pods on the default network.",
      labels: { "networking.example.com/policy-tier": "frontend", "policy-type": "ingress" },
    },
  ],
  "example-p-cudn": [
    {
      label: "example-p-cudn-svc",
      role: "Service",
      namespace: PROTOTYPE_NS,
      detail: "Example Service fronting workloads on example-p-cudn.",
    },
    {
      label: "example-p-cudn-route",
      role: "Route",
      namespace: PROTOTYPE_NS,
      detail: "Example Route publishing the CUDN Service.",
    },
  ],
  "example-l3-udn": [
    {
      label: "demo-mirror-api",
      role: "Service",
      namespace: "demo-mirror",
      detail: "Service on the demo-mirror Layer 3 UDN.",
    },
    {
      label: "demo-mirror-route",
      role: "Route",
      namespace: "demo-mirror",
      detail: "Route for north-south access to the UDN Service.",
    },
    {
      label: "deny-cross-namespace",
      role: "NetworkPolicy",
      namespace: "demo-mirror",
      detail: "NetworkPolicy isolating demo-mirror on this UDN.",
    },
  ],
  machinenet: [
    {
      label: "machinenet-ingress",
      role: "MultiNetworkPolicy",
      namespace: "openshift-machine-api",
      detail: "MultiNetworkPolicy for machinenet localnet attachment.",
    },
  ],
};

const SESSION_CONNECTIVITY_TEMPLATE: ConnectivitySeed[] = [
  {
    label: "workload-svc",
    role: "Service",
    namespace: PROTOTYPE_NS,
    detail: "Illustrative Service on this user-defined network.",
  },
  {
    label: "workload-route",
    role: "Route",
    namespace: PROTOTYPE_NS,
    detail: "Illustrative Route for workloads on this network.",
  },
  {
    label: "tenant-isolation",
    role: "NetworkPolicy",
    namespace: PROTOTYPE_NS,
    detail: "Illustrative NetworkPolicy scoped to this network.",
  },
];

function seedToCard(networkId: string, seed: ConnectivitySeed, index: number): Cnv1Card {
  return {
    id: `connectivity:${networkId}:${seed.role}:${index}`,
    label: seed.label,
    role: seed.role,
    tier: "connectivity",
    networkId,
    perNode: false,
    namespace: seed.namespace,
    detail: seed.detail,
    labels: seed.labels,
  };
}

/** Append Service, Route, and policy cards under the Kubernetes resources tier. */
export function appendConnectivityCards(networkId: string, cards: Cnv1Card[]): Cnv1Card[] {
  const seeds = CONNECTIVITY_BY_NETWORK[networkId] ?? (isSessionNetworkId(networkId) ? SESSION_CONNECTIVITY_TEMPLATE : []);
  if (seeds.length === 0) return cards;
  return [...cards, ...seeds.map((seed, index) => seedToCard(networkId, seed, index))];
}