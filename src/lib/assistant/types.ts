import type { CallTrace } from "../../services/types";

export type Tone = "positive" | "negative" | "neutral" | "warning";

export type Block =
  | { kind: "text"; text: string }
  | {
      kind: "table";
      caption?: string;
      columns: { key: string; label: string; align?: "left" | "right" }[];
      rows: Record<string, string>[];
      footnote?: string;
    }
  | { kind: "cards"; items: { title: string; value: string; hint?: string; tone?: Tone }[] }
  | { kind: "bars"; title: string; items: { label: string; value: number; display: string }[] }
  | { kind: "notice"; tone: "info" | "warning"; text: string }
  | {
      kind: "source";
      intent: string;
      filters: string[];
      calls: CallTrace[];
      calculation?: string;
    };

export interface AssistantReply {
  blocks: Block[];
  followUps: string[];
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text?: string;
  blocks?: Block[];
  followUps?: string[];
  error?: boolean;
  createdAt: string;
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
}
