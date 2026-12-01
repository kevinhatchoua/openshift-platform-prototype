import { Label } from "@patternfly/react-core";
import { heatLevel } from "../networkPolicyCatalog";
import type { PolicyPodImpactProps } from "./types";

export function PolicyPodImpact({ affectedPods, conditions, trafficMbps = 0 }: PolicyPodImpactProps) {
  const notReady = conditions.some((condition) => condition.status === "False");
  const level = heatLevel(trafficMbps);

  return (
    <span className="pf-v6-l-flex pf-m-gap-sm pf-m-align-items-center">
      <span>{affectedPods}</span>
      {affectedPods > 0 ? (
        <Label color="blue" isCompact aria-label={`Traffic level ${level}`}>
          {level} traffic
        </Label>
      ) : null}
      {notReady ? (
        <Label color="orange" isCompact>
          Not ready
        </Label>
      ) : null}
    </span>
  );
}