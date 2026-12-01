import type { ReactNode } from "react";
import { Button } from "@patternfly/react-core";
import { OpenShiftLightspeedIcon } from "../../../components/lightspeed/OpenShiftLightspeedIcon";
import { useTopologyLightspeed } from "./useTopologyLightspeed";
import { usePrototypeDemo } from "../../../contexts/PrototypeDemoContext";

type TopologyLightSpeedActionProps = {
  contextKey: string;
  children: ReactNode;
  variant?: "primary" | "secondary" | "link";
  size?: "sm" | "md";
  intent?: "troubleshoot" | "create" | "analyze";
  className?: string;
  isInline?: boolean;
};

/** Contextual entry to OpenShift LightSpeed from the networking topology UI. */
export function TopologyLightSpeedAction({
  contextKey,
  children,
  variant = "secondary",
  size = "sm",
  intent: _intent = "troubleshoot",
  className,
  isInline = false,
}: TopologyLightSpeedActionProps) {
  const { openTopologyLightspeed } = useTopologyLightspeed();
  const { networkingRelease } = usePrototypeDemo();
  const iconSize = size === "sm" ? 16 : 20;

  if (networkingRelease !== "5.2") return null;

  return (
    <Button
      variant={variant}
      size={size}
      isInline={isInline}
      className={className}
      icon={<OpenShiftLightspeedIcon size={iconSize} />}
      onClick={() => openTopologyLightspeed(contextKey)}
    >
      {children}
    </Button>
  );
}
