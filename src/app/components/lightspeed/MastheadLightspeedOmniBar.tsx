import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import {
  Button,
  Dropdown,
  DropdownItem,
  DropdownList,
  MenuToggle,
  Spinner,
} from "@patternfly/react-core";
import PaperPlaneIcon from "@patternfly/react-icons/dist/esm/icons/paper-plane-icon";
import SearchIcon from "@patternfly/react-icons/dist/esm/icons/search-icon";
import { useChat } from "../../contexts/ChatContext";
import { MastheadLightspeedPromptTransparency } from "./LightspeedLegalCopy";
import { OpenShiftLightspeedIcon } from "./OpenShiftLightspeedIcon";
import { LIGHTSPEED_BAR_PLACEHOLDER } from "./lightspeedModes";
import {
  RESOURCE_KIND_LABEL,
  SEARCH_PREFIXES,
  attentionResources,
  filterPaletteResources,
  filterPaletteSuggestions,
  filterRecentChats,
  isHistoryQuery,
  readRecentSearches,
  recordRecentSearch,
  type LightspeedBarMode,
  type PaletteResource,
  type SearchPrefixId,
} from "./lightspeedOmniPalette";

const LISTBOX_ID = "ocs-masthead-lightspeed-palette";
const MODE_STORAGE_KEY = "ocs-lightspeed-bar-mode";
const SUGGESTION_LATENCY_MS = 550;

type ActionRow = {
  key: string;
  title: string;
  detail: string;
  run: "navigate" | "ask" | "chat" | "query";
  value: string;
};

function readStoredMode(): LightspeedBarMode {
  try {
    return sessionStorage.getItem(MODE_STORAGE_KEY) === "search" ? "search" : "ask";
  } catch {
    return "ask";
  }
}

const BAR_MODES: Record<LightspeedBarMode, { label: string; description: string }> = {
  ask: {
    label: "Ask AI",
    description: "Ask OpenShift Lightspeed about this cluster",
  },
  search: {
    label: "Search",
    description: "Find pods, nodes, alerts, and other cluster resources",
  },
};

const KIND_ORDER: SearchPrefixId[] = ["pod", "alert", "node", "project", "route", "operator", "doc"];

function shortcutLabel(): string {
  if (typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.userAgent)) return "⌘K";
  return "Ctrl+K";
}

function toResourceRow(item: PaletteResource): ActionRow {
  return {
    key: item.id,
    title: item.label,
    detail: item.detail,
    run: "navigate",
    value: item.path,
  };
}

function groupResources(items: PaletteResource[]): { label: string; rows: ActionRow[] }[] {
  return KIND_ORDER.map((prefix) => ({
    label: RESOURCE_KIND_LABEL[prefix],
    rows: items.filter((item) => item.prefix === prefix).map(toResourceRow),
  })).filter((group) => group.rows.length > 0);
}

/** 5.2 masthead bar: Search and Ask AI are separate modes. */
export default function MastheadLightspeedOmniBar() {
  const navigate = useNavigate();
  const { clearMessages, submitLightspeedPrompt } = useChat();
  const inputRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<LightspeedBarMode>(readStoredMode);
  const [modeMenuOpen, setModeMenuOpen] = useState(false);
  const [value, setValue] = useState("");
  const [activeIndex, setActiveIndex] = useState(-1);
  const [dismissed, setDismissed] = useState(false);
  const [inputFocused, setInputFocused] = useState(false);
  const [suggestionsReady, setSuggestionsReady] = useState(false);
  const shortcut = useMemo(() => shortcutLabel(), []);
  const paletteOpen = inputFocused && !dismissed;
  const historyQuery = mode === "ask" && isHistoryQuery(value);

  useEffect(() => {
    if (mode !== "ask" || !paletteOpen || historyQuery) {
      setSuggestionsReady(false);
      return undefined;
    }
    setSuggestionsReady(false);
    const timer = window.setTimeout(() => setSuggestionsReady(true), SUGGESTION_LATENCY_MS);
    return () => window.clearTimeout(timer);
  }, [historyQuery, mode, paletteOpen, value]);

  useEffect(() => {
    setActiveIndex(-1);
  }, [mode, suggestionsReady, value]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setDismissed(false);
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const model = useMemo(() => {
    const resourceGroups =
      mode === "search"
        ? groupResources(value.trim() ? filterPaletteResources(value) : attentionResources())
        : [];
    const resourceRows = resourceGroups.flatMap((group) => group.rows);
    const suggestionRows =
      mode === "ask" && !historyQuery && suggestionsReady
        ? filterPaletteSuggestions(value).map(
            (item): ActionRow => ({
              key: item.id,
              title: item.text,
              detail: item.source,
              run: "ask",
              value: item.text,
            }),
          )
        : [];
    const chatRows =
      mode === "ask"
        ? filterRecentChats(value).map(
            (chat): ActionRow => ({
              key: chat.id,
              title: chat.title,
              detail: `${chat.when} · ${chat.prompt}`,
              run: "chat",
              value: chat.prompt,
            }),
          )
        : [];
    const recentSearchRows =
      mode === "search" && !value.trim()
        ? readRecentSearches().map(
            (search): ActionRow => ({
              key: search.id,
              title: search.query,
              detail: search.when,
              run: "query",
              value: search.query,
            }),
          )
        : [];
    const rows =
      mode === "search"
        ? [...resourceRows, ...recentSearchRows]
        : historyQuery
          ? chatRows
          : [...suggestionRows, ...chatRows];
    return { resourceGroups, resourceRows, suggestionRows, chatRows, recentSearchRows, rows };
  }, [historyQuery, mode, paletteOpen, suggestionsReady, value]);

  const safeIndex = activeIndex >= 0 && activeIndex < model.rows.length ? activeIndex : -1;
  const suggestionsLoading = mode === "ask" && paletteOpen && !historyQuery && !suggestionsReady;
  const showPrefixes = mode === "search" && value.trim().length === 0;
  const searchEmpty = mode === "search" && value.trim().length > 0 && model.resourceRows.length === 0;
  const searchResults = mode === "search" && !showPrefixes && !searchEmpty;

  const closePalette = () => {
    setDismissed(true);
    setActiveIndex(-1);
    setInputFocused(false);
    inputRef.current?.blur();
  };

  const selectMode = (next: LightspeedBarMode) => {
    setMode(next);
    try {
      sessionStorage.setItem(MODE_STORAGE_KEY, next);
    } catch {
      /* ignore */
    }
    setDismissed(false);
    inputRef.current?.focus();
  };

  const runRow = (row: ActionRow) => {
    if (row.run === "query") {
      setValue(row.value);
      setDismissed(false);
      setActiveIndex(-1);
      inputRef.current?.focus();
      return;
    }
    if (mode === "search" && value.trim()) {
      recordRecentSearch(value.trim());
    }
    if (row.run === "navigate") {
      navigate(row.value);
    } else if (row.run === "chat") {
      clearMessages();
      submitLightspeedPrompt(row.value);
    } else {
      submitLightspeedPrompt(row.value);
    }
    setValue("");
    closePalette();
  };

  const submit = () => {
    if (safeIndex >= 0) {
      runRow(model.rows[safeIndex]);
      return;
    }
    const text = value.trim();
    if (mode === "ask") {
      if (historyQuery) {
        if (model.rows[0]) runRow(model.rows[0]);
        return;
      }
      if (!text) return;
      submitLightspeedPrompt(text);
      setValue("");
      closePalette();
      return;
    }
    if (model.rows[0]) runRow(model.rows[0]);
  };

  let optionIndex = -1;
  const renderRow = (row: ActionRow) => {
    optionIndex += 1;
    const index = optionIndex;
    return (
      <button
        key={row.key}
        id={`${LISTBOX_ID}-${index}`}
        type="button"
        role="option"
        aria-selected={index === safeIndex}
        className={
          index === safeIndex
            ? "ocs-masthead-lightspeed__option is-active"
            : "ocs-masthead-lightspeed__option"
        }
        onMouseEnter={() => setActiveIndex(index)}
        onClick={() => runRow(row)}
      >
        <span className="ocs-masthead-lightspeed__option-title">{row.title}</span>
        {row.detail ? <span className="ocs-masthead-lightspeed__option-detail">{row.detail}</span> : null}
      </button>
    );
  };

  return (
    <form
      className="ocs-masthead-lightspeed ocs-masthead-lightspeed--omni"
      aria-label="OpenShift Lightspeed"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="ocs-masthead-lightspeed__mode" onMouseDown={(event) => event.preventDefault()}>
        <Dropdown
          className="ocs-masthead-lightspeed__mode-menu"
          isOpen={modeMenuOpen}
          zIndex={800}
          onOpenChange={setModeMenuOpen}
          onSelect={(_event, selected) => {
            if (selected === "search" || selected === "ask") selectMode(selected);
            setModeMenuOpen(false);
          }}
          toggle={(toggleRef) => (
            <MenuToggle
              ref={toggleRef}
              id="ocs-lightspeed-mode-toggle"
              className="ols-ask-toggle ols-ask-toggle--compact"
              onClick={() => setModeMenuOpen((open) => !open)}
              isExpanded={modeMenuOpen}
              aria-label={`Masthead bar mode, ${BAR_MODES[mode].label}`}
            >
              {mode === "ask" ? <OpenShiftLightspeedIcon size={16} /> : <SearchIcon />}
              <span>{BAR_MODES[mode].label}</span>
            </MenuToggle>
          )}
        >
          <DropdownList className="ols-ask-menu">
            {(Object.keys(BAR_MODES) as LightspeedBarMode[]).map((id) => (
              <DropdownItem
                key={id}
                value={id}
                icon={id === "ask" ? <OpenShiftLightspeedIcon size={16} /> : <SearchIcon />}
                description={BAR_MODES[id].description}
                isSelected={mode === id}
              >
                {BAR_MODES[id].label}
              </DropdownItem>
            ))}
          </DropdownList>
        </Dropdown>
      </div>
      <input
        ref={inputRef}
        className="ocs-masthead-lightspeed__input"
        value={value}
        placeholder={mode === "ask" ? LIGHTSPEED_BAR_PLACEHOLDER : "Search pods, nodes, alerts, and other resources…"}
        aria-label={mode === "ask" ? "Ask OpenShift Lightspeed about this cluster" : "Search pods, nodes, alerts, and other resources"}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={paletteOpen}
        aria-controls={paletteOpen ? LISTBOX_ID : undefined}
        aria-activedescendant={safeIndex >= 0 ? `${LISTBOX_ID}-${safeIndex}` : undefined}
        autoComplete="off"
        onFocus={() => {
          setInputFocused(true);
          setDismissed(false);
        }}
        onChange={(event) => {
          setValue(event.target.value);
          setDismissed(false);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" && model.rows.length > 0) {
            event.preventDefault();
            setDismissed(false);
            setActiveIndex((index) => (index < 0 ? 0 : (index + 1) % model.rows.length));
          } else if (event.key === "ArrowUp" && model.rows.length > 0) {
            event.preventDefault();
            setDismissed(false);
            setActiveIndex((index) => (index <= 0 ? model.rows.length - 1 : index - 1));
          } else if (event.key === "Escape" && !dismissed) {
            event.preventDefault();
            setDismissed(true);
            setActiveIndex(-1);
          }
        }}
        onBlur={() => {
          setInputFocused(false);
          setDismissed(true);
          setActiveIndex(-1);
        }}
      />
      {paletteOpen ? (
        <div className="ocs-masthead-lightspeed__palette" onMouseDown={(event) => event.preventDefault()}>
          <div
            id={LISTBOX_ID}
            role="listbox"
            aria-label={mode === "ask" ? "OpenShift Lightspeed suggestions" : "Cluster resource search"}
            aria-busy={suggestionsLoading}
            className={
              historyQuery || searchResults
                ? "ocs-masthead-lightspeed__palette-body ocs-masthead-lightspeed__palette-body--single"
                : "ocs-masthead-lightspeed__palette-body"
            }
          >
            {mode === "search" ? (
              searchEmpty ? (
                <div className="ocs-masthead-lightspeed__palette-empty">
                  <p>No resources match.</p>
                  <Button variant="link" isInline type="button" onClick={() => selectMode("ask")}>
                    Ask AI instead
                  </Button>
                </div>
              ) : showPrefixes ? (
                <>
                  <div className="ocs-masthead-lightspeed__palette-col">
                    <h2 className="ocs-masthead-lightspeed__palette-heading">Needs attention</h2>
                    {model.resourceGroups.length === 0 ? (
                      <p className="ocs-masthead-lightspeed__palette-note">Nothing in this cluster needs attention.</p>
                    ) : (
                      model.resourceGroups.map((group) => (
                        <div key={group.label}>
                          <h3 className="ocs-masthead-lightspeed__palette-subhead">{group.label}</h3>
                          {group.rows.map((row) => renderRow(row))}
                        </div>
                      ))
                    )}
                  </div>
                  <div className="ocs-masthead-lightspeed__palette-col">
                    <h2 className="ocs-masthead-lightspeed__palette-heading">Prefixed search</h2>
                    <div className="ocs-masthead-lightspeed__prefixes">
                      {SEARCH_PREFIXES.map((prefix) => (
                        <button
                          key={prefix.id}
                          type="button"
                          className="ocs-masthead-lightspeed__prefix"
                          onClick={() => {
                            setValue(prefix.key);
                            setDismissed(false);
                            inputRef.current?.focus();
                          }}
                        >
                          <span className="ocs-masthead-lightspeed__prefix-key">{prefix.key}</span>
                          {prefix.hint}
                        </button>
                      ))}
                    </div>
                    <h3 className="ocs-masthead-lightspeed__palette-heading ocs-masthead-lightspeed__palette-heading--section">
                      Recent searches
                    </h3>
                    {model.recentSearchRows.length === 0 ? (
                      <p className="ocs-masthead-lightspeed__palette-note">No recent searches yet.</p>
                    ) : (
                      model.recentSearchRows.map((row) => renderRow(row))
                    )}
                  </div>
                </>
              ) : (
                <div className="ocs-masthead-lightspeed__palette-col">
                  {model.resourceGroups.map((group) => (
                    <div key={group.label}>
                      <h3 className="ocs-masthead-lightspeed__palette-subhead">{group.label}</h3>
                      {group.rows.map((row) => renderRow(row))}
                    </div>
                  ))}
                </div>
              )
            ) : historyQuery ? (
              <div className="ocs-masthead-lightspeed__palette-col">
                <h2 className="ocs-masthead-lightspeed__palette-heading">Recent chats</h2>
                {model.chatRows.length === 0 ? (
                  <p className="ocs-masthead-lightspeed__palette-note">No earlier chats match.</p>
                ) : (
                  model.chatRows.map((row) => renderRow(row))
                )}
              </div>
            ) : (
              <>
                <div className="ocs-masthead-lightspeed__palette-col">
                  <h2 className="ocs-masthead-lightspeed__palette-heading">
                    {value.trim() ? "Suggestions" : "Sample prompts"}
                  </h2>
                  {suggestionsLoading ? (
                    <p className="ocs-masthead-lightspeed__palette-status" role="status">
                      <Spinner size="sm" aria-hidden />
                      Finding suggestions…
                    </p>
                  ) : model.suggestionRows.length === 0 ? (
                    <p className="ocs-masthead-lightspeed__palette-note">
                      No suggested prompts match. Press Enter to ask this question.
                    </p>
                  ) : (
                    model.suggestionRows.map((row) => renderRow(row))
                  )}
                </div>
                <div className="ocs-masthead-lightspeed__palette-col">
                  <h2 className="ocs-masthead-lightspeed__palette-heading">Recent chats</h2>
                  {model.chatRows.map((row) => renderRow(row))}
                </div>
              </>
            )}
          </div>
          <div className="ocs-masthead-lightspeed__palette-footer">
            <span>
              <kbd>↑</kbd>
              <kbd>↓</kbd> Navigate
            </span>
            <span>
              <kbd>Enter</kbd> Open
            </span>
            <span>
              <kbd>Esc</kbd> Close
            </span>
            <span>
              <kbd>{shortcut}</kbd> Open bar
            </span>
          </div>
          {mode === "ask" ? (
            <div className="ocs-masthead-lightspeed__legal-footer">
              <MastheadLightspeedPromptTransparency />
            </div>
          ) : null}
        </div>
      ) : null}
      <Button
        type="submit"
        variant="plain"
        aria-label={mode === "ask" ? "Send to OpenShift Lightspeed" : "Search"}
        icon={mode === "ask" ? <PaperPlaneIcon /> : <SearchIcon />}
        isDisabled={!value.trim()}
      />
    </form>
  );
}
