import type { LightspeedChatMode } from "./lightspeedModes";

export const OLS_CHAT_HISTORY_KEY = "ols-chat-conversations";
const MAX_CONVERSATIONS = 30;

export interface ChatMessage {
  id: string;
  type: "user" | "ai";
  content: string;
  timestamp: Date;
  suggestions?: string[];
  tools?: string[];
  sources?: Array<{ title: string; href: string }>;
  actions?: Array<{
    label: string;
    onClick: () => void;
  }>;
}

export interface ChatConversation {
  id: string;
  title: string;
  mode: LightspeedChatMode;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
}

interface StoredMessage {
  id: string;
  type: "user" | "ai";
  content: string;
  timestamp: string;
  suggestions?: string[];
  tools?: string[];
  sources?: Array<{ title: string; href: string }>;
}

interface StoredConversation {
  id: string;
  title: string;
  mode: LightspeedChatMode;
  messages: StoredMessage[];
  createdAt: string;
  updatedAt: string;
}

interface StoredHistory {
  activeId?: string;
  conversations?: StoredConversation[];
}

export function createConversationId(): string {
  return `conv-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function conversationTitle(messages: ChatMessage[]): string {
  const source =
    messages.find((message) => message.type === "user" && message.content.trim())?.content ??
    messages.find((message) => message.content.trim())?.content ??
    "Conversation";
  const oneLine = source.replace(/\s+/g, " ").trim();
  return oneLine.length > 72 ? `${oneLine.slice(0, 69)}…` : oneLine;
}

export function cloneChatMessage(message: ChatMessage): ChatMessage {
  return {
    id: message.id,
    type: message.type,
    content: message.content,
    timestamp: new Date(message.timestamp),
    suggestions: message.suggestions ? [...message.suggestions] : undefined,
    tools: message.tools ? [...message.tools] : undefined,
    sources: message.sources ? message.sources.map((source) => ({ ...source })) : undefined,
  };
}

function messagesMatch(left: ChatMessage[], right: ChatMessage[]): boolean {
  if (left.length !== right.length) return false;
  return left.every((message, index) => {
    const other = right[index];
    return message.id === other.id && message.type === other.type && message.content === other.content;
  });
}

/** Keep the open thread in the archive. An empty thread is omitted so History stays a list of real chats. */
export function syncActiveConversation(
  previous: ChatConversation[],
  activeId: string,
  messages: ChatMessage[],
  mode: LightspeedChatMode,
): ChatConversation[] {
  if (messages.length === 0) {
    const next = previous.filter((conversation) => conversation.id !== activeId);
    return next.length === previous.length ? previous : next;
  }

  const existing = previous.find((conversation) => conversation.id === activeId);
  if (existing && existing.mode === mode && messagesMatch(existing.messages, messages)) {
    return previous;
  }

  const now = new Date().toISOString();
  const entry: ChatConversation = {
    id: activeId,
    title: conversationTitle(messages),
    mode,
    messages: messages.map(cloneChatMessage),
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };

  return [entry, ...previous.filter((conversation) => conversation.id !== activeId)]
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
    .slice(0, MAX_CONVERSATIONS);
}

export function formatConversationTime(iso: string, now = Date.now()): string {
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return "";
  const minutes = Math.floor(Math.max(0, now - then) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return minutes === 1 ? "1 minute ago" : `${minutes} minutes ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours === 1 ? "1 hour ago" : `${hours} hours ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return new Date(then).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function hoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
}

function seedMessage(id: string, type: "user" | "ai", content: string, at: string): ChatMessage {
  return { id, type, content, timestamp: new Date(at) };
}

function seedConversations(): ChatConversation[] {
  const updateAt = hoursAgo(2);
  const crashAt = hoursAgo(26);
  const gitopsAt = hoursAgo(72);
  return [
    {
      id: "seed-cluster-update",
      title: "Is the cluster update to 4.19 blocked?",
      mode: "ask",
      createdAt: updateAt,
      updatedAt: updateAt,
      messages: [
        seedMessage(
          "seed-cluster-update-user",
          "user",
          "Is the cluster update to 4.19 blocked?",
          updateAt,
        ),
        seedMessage(
          "seed-cluster-update-ai",
          "ai",
          "The update to 4.19 is blocked by two failing pre-flight checks.\n\n**etcd member health** on master-1 is not ready.\n**ClusterVersion** is waiting on the `openshift-insights` operator.\n\nOpen Cluster Settings to review the blocking conditions.",
          updateAt,
        ),
      ],
    },
    {
      id: "seed-crashloop",
      title: "Why is payment-api crash looping?",
      mode: "troubleshooting",
      createdAt: crashAt,
      updatedAt: crashAt,
      messages: [
        seedMessage("seed-crashloop-user", "user", "Why is payment-api crash looping?", crashAt),
        seedMessage(
          "seed-crashloop-ai",
          "ai",
          "`payment-api-7c9f8d` in `payments` is crash looping because the container exits on a missing `PAYMENT_API_KEY`.\n\nCheck the `payment-api` Secret in that namespace, then roll the Deployment.",
          crashAt,
        ),
      ],
    },
    {
      id: "seed-gitops-sync",
      title: "GitOps sync failed for openshift-gitops",
      mode: "troubleshooting",
      createdAt: gitopsAt,
      updatedAt: gitopsAt,
      messages: [
        seedMessage(
          "seed-gitops-sync-user",
          "user",
          "GitOps sync failed for openshift-gitops",
          gitopsAt,
        ),
        seedMessage(
          "seed-gitops-sync-ai",
          "ai",
          "The `openshift-gitops` Application sync failed on an out-of-sync `Subscription`.\n\nThe desired channel does not match the installed operator. Compare the Git revision with the live Subscription, then sync again.",
          gitopsAt,
        ),
      ],
    },
  ];
}

function reviveMessage(raw: StoredMessage): ChatMessage | null {
  if (!raw || (raw.type !== "user" && raw.type !== "ai") || typeof raw.id !== "string" || typeof raw.content !== "string") {
    return null;
  }
  const timestamp = new Date(raw.timestamp);
  if (Number.isNaN(timestamp.getTime())) return null;
  return {
    id: raw.id,
    type: raw.type,
    content: raw.content,
    timestamp,
    suggestions: Array.isArray(raw.suggestions) ? raw.suggestions.filter((item) => typeof item === "string") : undefined,
    tools: Array.isArray(raw.tools) ? raw.tools.filter((item) => typeof item === "string") : undefined,
    sources: Array.isArray(raw.sources)
      ? raw.sources.filter((source) => source && typeof source.title === "string" && typeof source.href === "string")
      : undefined,
  };
}

function reviveConversation(raw: StoredConversation): ChatConversation | null {
  if (!raw || typeof raw.id !== "string" || (raw.mode !== "ask" && raw.mode !== "troubleshooting")) return null;
  if (!Array.isArray(raw.messages)) return null;
  const messages = raw.messages.map(reviveMessage).filter((message): message is ChatMessage => message !== null);
  if (messages.length === 0) return null;
  const createdAt = typeof raw.createdAt === "string" ? raw.createdAt : messages[0].timestamp.toISOString();
  const updatedAt = typeof raw.updatedAt === "string" ? raw.updatedAt : createdAt;
  return {
    id: raw.id,
    title: typeof raw.title === "string" && raw.title.trim() ? raw.title : conversationTitle(messages),
    mode: raw.mode,
    messages,
    createdAt,
    updatedAt,
  };
}

export interface LoadedChatHistory {
  conversations: ChatConversation[];
  activeId: string;
}

export function loadChatHistory(): LoadedChatHistory {
  if (typeof sessionStorage === "undefined") {
    return { conversations: seedConversations(), activeId: createConversationId() };
  }
  try {
    const raw = sessionStorage.getItem(OLS_CHAT_HISTORY_KEY);
    if (!raw) {
      return { conversations: seedConversations(), activeId: createConversationId() };
    }
    const parsed = JSON.parse(raw) as StoredHistory;
    if (!Array.isArray(parsed.conversations)) {
      return { conversations: seedConversations(), activeId: createConversationId() };
    }
    const conversations = parsed.conversations
      .map(reviveConversation)
      .filter((conversation): conversation is ChatConversation => conversation !== null);
    const activeId = typeof parsed.activeId === "string" && parsed.activeId ? parsed.activeId : createConversationId();
    return { conversations, activeId };
  } catch {
    return { conversations: seedConversations(), activeId: createConversationId() };
  }
}

export function persistChatHistory(state: LoadedChatHistory): void {
  try {
    const payload: StoredHistory = {
      activeId: state.activeId,
      conversations: state.conversations.map((conversation) => ({
        id: conversation.id,
        title: conversation.title,
        mode: conversation.mode,
        createdAt: conversation.createdAt,
        updatedAt: conversation.updatedAt,
        messages: conversation.messages.map((message) => ({
          id: message.id,
          type: message.type,
          content: message.content,
          timestamp: message.timestamp.toISOString(),
          suggestions: message.suggestions,
          tools: message.tools,
          sources: message.sources,
        })),
      })),
    };
    sessionStorage.setItem(OLS_CHAT_HISTORY_KEY, JSON.stringify(payload));
  } catch {
    /* sessionStorage unavailable */
  }
}

export function messagesForActive(state: LoadedChatHistory): ChatMessage[] {
  const active = state.conversations.find((conversation) => conversation.id === state.activeId);
  return active ? active.messages.map(cloneChatMessage) : [];
}

export function modeForActive(state: LoadedChatHistory): LightspeedChatMode {
  return state.conversations.find((conversation) => conversation.id === state.activeId)?.mode ?? "ask";
}
