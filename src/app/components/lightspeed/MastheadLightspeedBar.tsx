import { useMemo, useRef, useState } from "react";
import { Button, Menu, MenuContent, MenuGroup, MenuItem, MenuList } from "@patternfly/react-core";
import CommentIcon from "@patternfly/react-icons/dist/esm/icons/comment-icon";
import PaperPlaneIcon from "@patternfly/react-icons/dist/esm/icons/paper-plane-icon";
import WrenchIcon from "@patternfly/react-icons/dist/esm/icons/wrench-icon";
import { useChat } from "../../contexts/ChatContext";
import { usePrototypeDemo } from "../../contexts/PrototypeDemoContext";
import MastheadLightspeedOmniBar from "./MastheadLightspeedOmniBar";
import { OpenShiftLightspeedIcon } from "./OpenShiftLightspeedIcon";
import { MastheadLightspeedPromptTransparency } from "./LightspeedLegalCopy";
import {
  LIGHTSPEED_BAR_PLACEHOLDER,
  LIGHTSPEED_CHAT_MODES,
  lightspeedPromptSuggestions,
  type LightspeedChatMode,
} from "./lightspeedModes";

const SUGGEST_LIST_ID = "ocs-masthead-lightspeed-suggestions";
const MODE_ITEM_PREFIX = "lightspeed-mode:";

const MODE_ICONS: Record<LightspeedChatMode, typeof CommentIcon> = {
  ask: CommentIcon,
  troubleshooting: WrenchIcon,
};

/** 5.1 masthead prompt: transparency notice and Chat or Troubleshooting. 5.2 uses the omni bar. */
function MastheadLightspeedBar51() {
  const { olsRelease } = usePrototypeDemo();
  const mastheadModeMenu = olsRelease === "5.1";
  const mastheadSuggestions = olsRelease === "5.2";
  const { chatMode, setChatMode, submitLightspeedPrompt } = useChat();
  const [value, setValue] = useState("");
  const [activeIndex, setActiveIndex] = useState(-1);
  const [suggestionsDismissed, setSuggestionsDismissed] = useState(false);
  const [inputFocused, setInputFocused] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const suggestions = useMemo(
    () => (mastheadSuggestions ? lightspeedPromptSuggestions(chatMode, value) : []),
    [chatMode, mastheadSuggestions, value],
  );
  const promptPanelOpen = !suggestionsDismissed && inputFocused;
  const suggestionsOpen = mastheadSuggestions && promptPanelOpen && suggestions.length > 0;
  const hasTypedQuery = value.trim().length > 0;
  const promptGroupLabel = hasTypedQuery ? "AI suggestions" : "Sample prompts";

  const submitText = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    submitLightspeedPrompt(trimmed);
    setValue("");
    setActiveIndex(-1);
    setSuggestionsDismissed(false);
  };

  const submit = () => {
    if (suggestionsOpen && activeIndex >= 0 && suggestions[activeIndex]) {
      submitText(suggestions[activeIndex]);
      return;
    }
    submitText(value);
  };

  return (
    <form
      ref={formRef}
      className="ocs-masthead-lightspeed"
      aria-label="OpenShift Lightspeed"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <OpenShiftLightspeedIcon size={20} title="OpenShift Lightspeed" />
      <input
        ref={inputRef}
        className="ocs-masthead-lightspeed__input"
        value={value}
        placeholder={LIGHTSPEED_BAR_PLACEHOLDER}
        aria-label="Ask OpenShift Lightspeed about this cluster"
        role={mastheadSuggestions ? "combobox" : "textbox"}
        aria-autocomplete={mastheadSuggestions ? "list" : undefined}
        aria-expanded={promptPanelOpen}
        aria-controls={promptPanelOpen ? SUGGEST_LIST_ID : undefined}
        aria-activedescendant={
          suggestionsOpen && activeIndex >= 0 ? `${SUGGEST_LIST_ID}-${activeIndex}` : undefined
        }
        onFocus={() => {
          setInputFocused(true);
          setSuggestionsDismissed(false);
        }}
        onChange={(event) => {
          setValue(event.target.value);
          setActiveIndex(-1);
          setSuggestionsDismissed(false);
        }}
        onKeyDown={(event) => {
          if (!mastheadSuggestions) return;
          if (event.key === "ArrowDown" && suggestions.length > 0) {
            event.preventDefault();
            setSuggestionsDismissed(false);
            setActiveIndex((index) => (index + 1) % suggestions.length);
          } else if (event.key === "ArrowUp" && suggestions.length > 0) {
            event.preventDefault();
            setSuggestionsDismissed(false);
            setActiveIndex((index) => (index <= 0 ? suggestions.length - 1 : index - 1));
          } else if (event.key === "Escape") {
            if (suggestionsOpen) {
              setSuggestionsDismissed(true);
              setActiveIndex(-1);
            }
          }
        }}
        onBlur={() => {
          setInputFocused(false);
          setSuggestionsDismissed(true);
          setActiveIndex(-1);
        }}
      />
      {promptPanelOpen ? (
        <Menu
          id={SUGGEST_LIST_ID}
          className="ocs-masthead-lightspeed__suggest"
          aria-label={
            mastheadSuggestions
              ? "OpenShift Lightspeed AI transparency and suggestions"
              : mastheadModeMenu
                ? "OpenShift Lightspeed AI transparency and mode"
                : "OpenShift Lightspeed AI transparency"
          }
          onSelect={(_event, itemId) => {
            if (typeof itemId !== "string") return;
            if (itemId.startsWith(MODE_ITEM_PREFIX)) {
              if (!mastheadModeMenu) return;
              const mode = itemId.slice(MODE_ITEM_PREFIX.length);
              if (mode === "ask" || mode === "troubleshooting") {
                setChatMode(mode);
                setActiveIndex(-1);
                inputRef.current?.focus();
              }
              return;
            }
            if (mastheadSuggestions) submitText(itemId);
          }}
        >
          <MenuContent>
            <MastheadLightspeedPromptTransparency />
            {mastheadModeMenu ? (
              <MenuGroup label="Mode" labelHeadingLevel="h2">
                <MenuList className="ols-ask-menu ocs-masthead-lightspeed__mode-list">
                  {(Object.keys(LIGHTSPEED_CHAT_MODES) as LightspeedChatMode[]).map((mode) => {
                    const option = LIGHTSPEED_CHAT_MODES[mode];
                    const Icon = MODE_ICONS[mode];
                    return (
                      <MenuItem
                        key={mode}
                        itemId={`${MODE_ITEM_PREFIX}${mode}`}
                        icon={<Icon aria-hidden />}
                        description={option.description}
                        isSelected={chatMode === mode}
                        onMouseDown={(event) => event.preventDefault()}
                      >
                        {option.label}
                      </MenuItem>
                    );
                  })}
                </MenuList>
              </MenuGroup>
            ) : null}
            {mastheadSuggestions && suggestions.length > 0 ? (
              <MenuGroup label={promptGroupLabel} labelHeadingLevel="h2">
                <MenuList>
                  {suggestions.map((prompt, index) => (
                    <MenuItem
                      key={prompt}
                      itemId={prompt}
                      id={`${SUGGEST_LIST_ID}-${index}`}
                      isActive={index === activeIndex}
                      onMouseDown={(event) => event.preventDefault()}
                    >
                      {prompt}
                    </MenuItem>
                  ))}
                </MenuList>
              </MenuGroup>
            ) : null}
          </MenuContent>
        </Menu>
      ) : null}
      <Button
        type="submit"
        variant="plain"
        aria-label="Send to OpenShift Lightspeed"
        icon={<PaperPlaneIcon />}
        isDisabled={!value.trim()}
      />
    </form>
  );
}

export default function MastheadLightspeedBar() {
  const { olsRelease } = usePrototypeDemo();
  if (olsRelease === "5.2") return <MastheadLightspeedOmniBar />;
  return <MastheadLightspeedBar51 />;
}
