import type { TopologyEditorKind } from "./networkingCreateModals";
import type { TopologyDetailSelection } from "./topology/TopologyDetailPanel";
import { isLogicalNetworkNodeData, isResourceNodeData, isWorkloadNodeData } from "./topology/topologyNodeData";

export type { TopologyEditorKind };

export type TopologyEditorSession = {
  kind: TopologyEditorKind;
  mode: "create" | "edit";
  initialName?: string;
  initialNamespace?: string;
  /** Stable explorer network id when editing an object on the ladder or in the snapshot. */
  sourceNetworkId?: string;
};

export const EDITOR_KIND_LABEL: Record<TopologyEditorKind, string> = {
  "node-network-configuration": "Node network configuration",
  "network-attachment-definition": "NetworkAttachmentDefinition",
  "user-defined-network": "UserDefinedNetwork",
  "cluster-user-defined-network": "ClusterUserDefinedNetwork",
  "node-network-configuration-policy": "NodeNetworkConfigurationPolicy",
  service: "Service",
  route: "Route",
  "network-policy": "NetworkPolicy",
  "multi-network-policy": "MultiNetworkPolicy",
};

export function editorTitle(session: TopologyEditorSession): string {
  if (session.kind === "node-network-configuration") return EDITOR_KIND_LABEL[session.kind];
  const verb = session.mode === "edit" ? "Edit" : "Create";
  return `${verb} ${EDITOR_KIND_LABEL[session.kind]}`;
}

const HOST_KINDS = new Set(["bridge", "interface", "tunnel", "port"]);

/** Edit session for a graph selection. Null means Configure still navigates away. */
export function editorFromSelection(selection: TopologyDetailSelection): TopologyEditorSession | null {
  if (selection.edgeData || !selection.data) return null;
  const data = selection.data;

  if (isWorkloadNodeData(data)) {
    if (data.attachment.kind === "vm") return null;
    if (!data.attachment.networkLabel) return null;
    return {
      kind: "network-attachment-definition",
      mode: "edit",
      initialName: data.attachment.networkLabel,
      initialNamespace: data.attachment.namespace,
    };
  }

  if (isLogicalNetworkNodeData(data) || (isResourceNodeData(data) && (data.kind === "udn" || data.kind === "cudn"))) {
    const kind = data.kind === "cudn" ? "cluster-user-defined-network" : "user-defined-network";
    const namespace =
      "targetNodeLabel" in data.resource ? data.resource.targetNodeLabel : undefined;
    return {
      kind,
      mode: "edit",
      initialName: data.resource.label,
      initialNamespace: kind === "user-defined-network" ? namespace : undefined,
    };
  }

  if (isResourceNodeData(data) && HOST_KINDS.has(data.kind)) {
    return {
      kind: "node-network-configuration-policy",
      mode: "edit",
      initialName: data.resource.label,
    };
  }

  return null;
}
