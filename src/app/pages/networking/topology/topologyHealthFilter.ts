export type TopologyHealthFilter = "all" | "healthy" | "unhealthy" | "warning" | "failed";

export type ObjectHealthStatus = "success" | "warning" | "danger";

export const TOPOLOGY_HEALTH_FILTER_OPTIONS: { id: TopologyHealthFilter; label: string }[] = [
  { id: "all", label: "All health statuses" },
  { id: "unhealthy", label: "Unhealthy" },
  { id: "healthy", label: "Healthy" },
  { id: "warning", label: "Warning" },
  { id: "failed", label: "Failed" },
];

export function isTopologyHealthFilter(value: unknown): value is TopologyHealthFilter {
  return typeof value === "string" && TOPOLOGY_HEALTH_FILTER_OPTIONS.some((opt) => opt.id === value);
}

export function healthFilterLabel(filter: TopologyHealthFilter): string {
  return TOPOLOGY_HEALTH_FILTER_OPTIONS.find((opt) => opt.id === filter)?.label ?? "All health statuses";
}

export function healthMatchesFilter(status: ObjectHealthStatus, filter: TopologyHealthFilter): boolean {
  if (filter === "all") return true;
  if (filter === "healthy") return status === "success";
  if (filter === "unhealthy") return status === "warning" || status === "danger";
  if (filter === "warning") return status === "warning";
  if (filter === "failed") return status === "danger";
  return true;
}