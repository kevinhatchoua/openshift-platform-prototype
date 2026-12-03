import type { LabelProps } from "@patternfly/react-core";
import type { Cnv1NetworkKind } from "./cnv1Model";

/** Compact label color for default / CUDN / UDN; column top border uses the matching modifier class. */
export function networkKindLabelColor(kind: Cnv1NetworkKind): NonNullable<LabelProps["color"]> {
  if (kind === "UDN") return "teal";
  if (kind === "CUDN") return "purple";
  return "grey";
}

export function networkColumnModifierClass(kind: Cnv1NetworkKind): string {
  if (kind === "default") return "ocs-topo-explorer__column--default";
  if (kind === "CUDN") return "ocs-topo-explorer__column--cudn";
  return "ocs-topo-explorer__column--udn";
}

export function conditionStatusLabelColor(severity: "danger" | "warning"): NonNullable<LabelProps["color"]> {
  return severity === "danger" ? "red" : "orange";
}