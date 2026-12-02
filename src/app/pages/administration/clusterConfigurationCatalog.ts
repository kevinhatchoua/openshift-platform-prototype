import { useSyncExternalStore } from "react";

export interface ClusterConfigResource {
  name: string;
  apiVersion: string;
  kind: string;
}

export const CLUSTER_CONFIG_RESOURCES_SEED: ClusterConfigResource[] = [
  { name: "cluster", apiVersion: "config.openshift.io/v1", kind: "APIServer" },
  { name: "cluster", apiVersion: "config.openshift.io/v1", kind: "Authentication" },
  { name: "cluster", apiVersion: "config.openshift.io/v1", kind: "Build" },
  { name: "cluster", apiVersion: "config.openshift.io/v1", kind: "Console" },
  { name: "cluster", apiVersion: "config.openshift.io/v1", kind: "OpenShiftLightspeed" },
  { name: "cluster", apiVersion: "config.openshift.io/v1", kind: "DNS" },
  { name: "cluster", apiVersion: "config.openshift.io/v1", kind: "FeatureGate" },
  { name: "cluster", apiVersion: "config.openshift.io/v1", kind: "Image" },
  { name: "cluster", apiVersion: "config.openshift.io/v1", kind: "Infrastructure" },
  { name: "cluster", apiVersion: "config.openshift.io/v1", kind: "Ingress" },
  { name: "cluster", apiVersion: "config.openshift.io/v1", kind: "Network" },
  { name: "cluster", apiVersion: "config.openshift.io/v1", kind: "Node" },
  { name: "cluster", apiVersion: "config.openshift.io/v1", kind: "OAuth" },
  { name: "cluster", apiVersion: "config.openshift.io/v1", kind: "OperatorHub" },
  { name: "cluster", apiVersion: "config.openshift.io/v1", kind: "Project" },
  { name: "cluster", apiVersion: "config.openshift.io/v1", kind: "Proxy" },
  { name: "cluster", apiVersion: "config.openshift.io/v1", kind: "Scheduler" },
];

const CONFIGURATION_LIST_PATH = "/administration/cluster-settings?tab=configuration";

export function clusterConfigurationListPath(): string {
  return CONFIGURATION_LIST_PATH;
}

export function clusterConfigurationDetailPath(kind: string): string {
  return `/administration/cluster-settings/configuration/${encodeURIComponent(kind)}`;
}

export function clusterConfigurationApiDocHref(resource: ClusterConfigResource): string {
  const [group, version] = resource.apiVersion.split("/");
  const docKind =
    resource.kind === "OpenShiftLightspeed" ? "console" : resource.kind.toLowerCase();
  return `https://docs.openshift.com/container-platform/latest/rest_api/config_apis/${docKind}-${group}-${version}.html`;
}

export function findClusterConfigResource(kind: string): ClusterConfigResource | undefined {
  return getClusterConfigResources().find((row) => row.kind === kind);
}

const DELETED_KINDS_KEY = "prototype-cluster-config-deleted-kinds";

function readDeletedKinds(): Set<string> {
  try {
    const raw = sessionStorage.getItem(DELETED_KINDS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as string[];
    return new Set(parsed);
  } catch {
    return new Set();
  }
}

function writeDeletedKinds(kinds: Set<string>): void {
  sessionStorage.setItem(DELETED_KINDS_KEY, JSON.stringify([...kinds]));
}

let deletedKinds = readDeletedKinds();
const listeners = new Set<() => void>();

function emit(): void {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

let cachedResources: ClusterConfigResource[] = CLUSTER_CONFIG_RESOURCES_SEED;
let cachedDeletedSignature = "";

function deletedKindsSignature(): string {
  return [...deletedKinds].sort().join("\0");
}

export function getClusterConfigResources(): ClusterConfigResource[] {
  const signature = deletedKindsSignature();
  if (signature === cachedDeletedSignature) {
    return cachedResources;
  }
  cachedDeletedSignature = signature;
  cachedResources = CLUSTER_CONFIG_RESOURCES_SEED.filter((row) => !deletedKinds.has(row.kind));
  return cachedResources;
}

export function useClusterConfigResources(): ClusterConfigResource[] {
  return useSyncExternalStore(subscribe, getClusterConfigResources, getClusterConfigResources);
}

export function deleteClusterConfigResource(kind: string): void {
  if (deletedKinds.has(kind)) return;
  deletedKinds = new Set(deletedKinds);
  deletedKinds.add(kind);
  writeDeletedKinds(deletedKinds);
  emit();
}

export function isLightspeedConfigResource(kind: string): boolean {
  return kind === "OpenShiftLightspeed";
}