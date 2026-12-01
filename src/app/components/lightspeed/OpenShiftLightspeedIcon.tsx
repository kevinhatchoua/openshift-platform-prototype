import RobotIcon from "@patternfly/react-icons/dist/esm/icons/robot-icon";

/** PatternFly robot mark for OpenShift Lightspeed (chat / assistant entry points). */
export function OpenShiftLightspeedIcon({
  size = 32,
  className,
  title,
}: {
  size?: number;
  className?: string;
  title?: string;
}) {
  return (
    <span
      className={className ? `ols-logo ${className}` : "ols-logo"}
      style={{ width: size, height: size }}
      aria-hidden={title ? undefined : true}
    >
      <RobotIcon style={{ width: size, height: size }} aria-hidden />
      {title ? <span className="pf-v6-screen-reader">{title}</span> : null}
    </span>
  );
}