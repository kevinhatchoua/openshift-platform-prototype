import { createPortal } from "react-dom";
import { Button, Tooltip } from "@patternfly/react-core";
import { useChat } from "../../contexts/ChatContext";

/**
 * Bottom-right OpenShift Lightspeed launcher (conversation entry).
 * Masthead {@link MastheadLightspeedBar} remains the prompt / search affordance; this opens the panel directly.
 */
export default function LightspeedLauncherFab() {
  const { isOpen, setIsOpen } = useChat();

  if (typeof document === "undefined" || isOpen) {
    return null;
  }

  return createPortal(
    <Tooltip content="Open OpenShift Lightspeed chat">
      <Button
        type="button"
        variant="plain"
        className="ocs-lightspeed-fab"
        aria-label="Open OpenShift Lightspeed chat"
        onClick={() => setIsOpen(true)}
      >
        <img
          src="/lightspeed-fab.png"
          alt=""
          className="ocs-lightspeed-fab__icon"
          width={48}
          height={48}
          decoding="async"
        />
      </Button>
    </Tooltip>,
    document.body,
  );
}