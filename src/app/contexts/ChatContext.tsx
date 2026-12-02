import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from "react";
import type { LightspeedChatMode } from "../components/lightspeed/lightspeedModes";
import {
  cloneChatMessage,
  createConversationId,
  loadChatHistory,
  messagesForActive,
  modeForActive,
  persistChatHistory,
  syncActiveConversation,
  type ChatConversation,
  type ChatMessage,
} from "../components/lightspeed/lightspeedHistory";

export type { ChatConversation, ChatMessage };

export type LightspeedPendingPrompt = { ticket: number; text: string };

let lightspeedPromptTicket = 0;

interface ChatContextType {
  messages: ChatMessage[];
  addMessage: (message: Omit<ChatMessage, "id" | "timestamp">) => void;
  replaceMessage: (id: string, message: Omit<ChatMessage, "id" | "timestamp">) => void;
  clearMessages: () => void;
  conversations: ChatConversation[];
  activeConversationId: string;
  startNewChat: () => void;
  openConversation: (id: string) => void;
  deleteConversation: (id: string) => void;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  context: string;
  setContext: (context: string) => void;
  currentPage: string;
  setCurrentPage: (page: string) => void;
  chatMode: LightspeedChatMode;
  setChatMode: (mode: LightspeedChatMode) => void;
  pendingPrompt: LightspeedPendingPrompt | null;
  submitLightspeedPrompt: (text: string) => void;
  clearPendingPrompt: () => void;
}

const ChatContext = createContext<ChatContextType | undefined>(undefined);

export function ChatProvider({ children }: { children: ReactNode }) {
  const [snapshot] = useState(loadChatHistory);
  const [messages, setMessages] = useState<ChatMessage[]>(() => messagesForActive(snapshot));
  const [conversations, setConversations] = useState<ChatConversation[]>(snapshot.conversations);
  const [activeId, setActiveId] = useState(snapshot.activeId);
  const [isOpen, setIsOpen] = useState(false);
  const [context, setContext] = useState("");
  const [currentPage, setCurrentPage] = useState("/");
  const [chatMode, setChatMode] = useState<LightspeedChatMode>(() => modeForActive(snapshot));
  const [pendingPrompt, setPendingPrompt] = useState<LightspeedPendingPrompt | null>(null);
  const messageCounterRef = useRef(0);
  const activeIdRef = useRef(activeId);
  const conversationsRef = useRef(conversations);
  activeIdRef.current = activeId;
  conversationsRef.current = conversations;
  if (messageCounterRef.current === 0) {
    messageCounterRef.current = messages.length + 1;
  }

  useEffect(() => {
    setConversations((previous) => syncActiveConversation(previous, activeId, messages, chatMode));
  }, [activeId, messages, chatMode]);

  useEffect(() => {
    persistChatHistory({ conversations, activeId });
  }, [conversations, activeId]);

  const submitLightspeedPrompt = useCallback((text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    lightspeedPromptTicket += 1;
    setPendingPrompt({ ticket: lightspeedPromptTicket, text: trimmed });
    setIsOpen(true);
  }, []);

  const clearPendingPrompt = useCallback(() => {
    setPendingPrompt(null);
  }, []);

  const addMessage = (message: Omit<ChatMessage, "id" | "timestamp">) => {
    const next = messageCounterRef.current;
    messageCounterRef.current += 1;
    const newMessage: ChatMessage = {
      ...message,
      id: `msg-${next}-${Date.now()}`,
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, newMessage]);
  };

  const replaceMessage = (id: string, message: Omit<ChatMessage, "id" | "timestamp">) => {
    setMessages((prev) =>
      prev.map((existing) =>
        existing.id === id
          ? { ...message, id, timestamp: new Date() }
          : existing,
      ),
    );
  };

  const beginNewConversation = useCallback(() => {
    setMessages([]);
    messageCounterRef.current = 1;
    setActiveId(createConversationId());
  }, []);

  const openConversation = useCallback((id: string) => {
    const found = conversationsRef.current.find((conversation) => conversation.id === id);
    if (!found) return;
    setMessages(found.messages.map(cloneChatMessage));
    setChatMode(found.mode);
    messageCounterRef.current = found.messages.length + 1;
    setActiveId(id);
  }, []);

  const deleteConversation = useCallback((id: string) => {
    setConversations((previous) => previous.filter((conversation) => conversation.id !== id));
    if (activeIdRef.current !== id) return;
    setMessages([]);
    messageCounterRef.current = 1;
    setActiveId(createConversationId());
  }, []);

  return (
    <ChatContext.Provider
      value={{
        messages,
        addMessage,
        replaceMessage,
        clearMessages: beginNewConversation,
        conversations,
        activeConversationId: activeId,
        startNewChat: beginNewConversation,
        openConversation,
        deleteConversation,
        isOpen,
        setIsOpen,
        context,
        setContext,
        currentPage,
        setCurrentPage,
        chatMode,
        setChatMode,
        pendingPrompt,
        submitLightspeedPrompt,
        clearPendingPrompt,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
}

export function useChat() {
  const context = useContext(ChatContext);
  if (context === undefined) {
    if (import.meta.env.DEV) {
      console.warn("useChat called outside ChatProvider - using fallback context");
      return {
        messages: [],
        addMessage: () => {},
        replaceMessage: () => {},
        clearMessages: () => {},
        conversations: [],
        activeConversationId: "",
        startNewChat: () => {},
        openConversation: () => {},
        deleteConversation: () => {},
        isOpen: false,
        setIsOpen: () => {},
        context: "",
        setContext: () => {},
        currentPage: "/",
        setCurrentPage: () => {},
        chatMode: "ask",
        setChatMode: () => {},
        pendingPrompt: null,
        submitLightspeedPrompt: () => {},
        clearPendingPrompt: () => {},
      } as ChatContextType;
    }
    throw new Error("useChat must be used within a ChatProvider");
  }
  return context;
}
