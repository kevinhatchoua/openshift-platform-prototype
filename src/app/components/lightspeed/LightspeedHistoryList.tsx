import { Trash2 } from "@/lib/pfIcons";
import { Button } from "@patternfly/react-core";
import type { ChatConversation } from "./lightspeedHistory";
import { formatConversationTime } from "./lightspeedHistory";
import { LIGHTSPEED_CHAT_MODES } from "./lightspeedModes";

interface LightspeedHistoryListProps {
  conversations: ChatConversation[];
  activeId: string;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
}

export default function LightspeedHistoryList({
  conversations,
  activeId,
  onOpen,
  onDelete,
}: LightspeedHistoryListProps) {
  if (conversations.length === 0) {
    return (
      <p className="ols-history__empty">
        Previous conversations show up here. Start a chat and you can return to it later.
      </p>
    );
  }

  const ordered = [...conversations].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));

  return (
    <ul className="ols-history" aria-label="Previous conversations">
      {ordered.map((conversation) => {
        const current = conversation.id === activeId;
        const meta = [
          LIGHTSPEED_CHAT_MODES[conversation.mode].label,
          formatConversationTime(conversation.updatedAt),
          current ? "Current" : "",
        ]
          .filter(Boolean)
          .join(" · ");
        return (
          <li key={conversation.id} className={current ? "ols-history__row is-current" : "ols-history__row"}>
            <button type="button" className="ols-history__open" aria-current={current ? "true" : undefined} onClick={() => onOpen(conversation.id)}>
              <span className="ols-history__title">{conversation.title}</span>
              <span className="ols-history__meta">{meta}</span>
            </button>
            <Button
              variant="plain"
              className="ols-history__delete"
              aria-label={`Delete conversation ${conversation.title}`}
              icon={<Trash2 />}
              onClick={() => onDelete(conversation.id)}
            />
          </li>
        );
      })}
    </ul>
  );
}
