import type { KeyboardEvent, MouseEvent } from "react";
import CommentIcon from "@patternfly/react-icons/dist/esm/icons/comment-icon";
import WrenchIcon from "@patternfly/react-icons/dist/esm/icons/wrench-icon";
import { ToggleGroup, ToggleGroupItem } from "@patternfly/react-core";
import { useChat } from "../../contexts/ChatContext";
import { LIGHTSPEED_CHAT_MODES, type LightspeedChatMode } from "./lightspeedModes";

const MODE_ICONS: Record<LightspeedChatMode, typeof CommentIcon> = {
  ask: CommentIcon,
  troubleshooting: WrenchIcon,
};

/** Chat / Troubleshooting mode for masthead (5.1): compact toggle beside the prompt bar. */
export default function LightspeedModeToggleGroup({ onChange }: { onChange?: () => void }) {
  const { chatMode, setChatMode } = useChat();

  const select = (_event: MouseEvent | KeyboardEvent, selected: boolean, mode: LightspeedChatMode) => {
    if (!selected) return;
    setChatMode(mode);
    onChange?.();
  };

  return (
    <ToggleGroup
      aria-label="OpenShift Lightspeed mode"
      className="ocs-lightspeed-mode-toggle"
      isCompact
    >
      {(Object.keys(LIGHTSPEED_CHAT_MODES) as LightspeedChatMode[]).map((mode) => {
        const option = LIGHTSPEED_CHAT_MODES[mode];
        const Icon = MODE_ICONS[mode];
        return (
          <ToggleGroupItem
            key={mode}
            buttonId={`ocs-lightspeed-mode-${mode}`}
            text={option.label}
            icon={<Icon aria-hidden />}
            isSelected={chatMode === mode}
            onChange={(event, selected) => select(event, selected, mode)}
          />
        );
      })}
    </ToggleGroup>
  );
}