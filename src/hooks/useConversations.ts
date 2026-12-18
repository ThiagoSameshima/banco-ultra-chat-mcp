import { useCallback, useEffect, useMemo, useState } from "react";
import type { ChatMessage, Conversation } from "../lib/assistant/types";

const STORAGE_KEY = "banco-ultra.conversations.v1";
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const now = () => new Date().toISOString();

function load(): Conversation[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Conversation[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function newConversation(): Conversation {
  const ts = now();
  return { id: uid(), title: "Nova conversa", createdAt: ts, updatedAt: ts, messages: [] };
}

/**
 * Histórico de conversas salvo no navegador (localStorage).
 * Guarda apenas perguntas e respostas sobre dados fictícios — nunca credenciais.
 */
export function useConversations() {
  const [conversations, setConversations] = useState<Conversation[]>(() => {
    const list = load();
    return list.length ? list : [newConversation()];
  });
  const [activeId, setActiveId] = useState<string>(() => conversations[0].id);

  useEffect(() => {
    try {
      // Não salva conversas vazias
      localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations.filter((c) => c.messages.length)));
    } catch {
      /* armazenamento indisponível: segue só em memória */
    }
  }, [conversations]);

  const active = useMemo(
    () => conversations.find((c) => c.id === activeId) ?? conversations[0],
    [conversations, activeId],
  );

  const startNew = useCallback(() => {
    if (active && active.messages.length === 0) return; // já está numa conversa vazia
    const c = newConversation();
    setConversations((list) => [c, ...list.filter((x) => x.messages.length)]);
    setActiveId(c.id);
  }, [active]);

  const select = useCallback((id: string) => {
    setConversations((list) => list.filter((x) => x.messages.length || x.id === id));
    setActiveId(id);
  }, []);

  const remove = useCallback(
    (id: string) => {
      setConversations((list) => {
        const rest = list.filter((x) => x.id !== id);
        if (!rest.length) {
          const c = newConversation();
          setActiveId(c.id);
          return [c];
        }
        if (id === activeId) setActiveId(rest[0].id);
        return rest;
      });
    },
    [activeId],
  );

  const append = useCallback((conversationId: string, msg: Omit<ChatMessage, "id" | "createdAt">) => {
    const full: ChatMessage = { ...msg, id: uid(), createdAt: now() };
    setConversations((list) =>
      list
        .map((c) => {
          if (c.id !== conversationId) return c;
          const title =
            c.messages.length === 0 && msg.role === "user" && msg.text
              ? msg.text.slice(0, 48) + (msg.text.length > 48 ? "…" : "")
              : c.title;
          return { ...c, title, updatedAt: full.createdAt, messages: [...c.messages, full] };
        })
        .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1)),
    );
    return full;
  }, []);

  return { conversations, active, startNew, select, remove, append };
}
