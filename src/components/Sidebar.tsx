import { MessageSquarePlus, Trash2, X } from "lucide-react";
import type { Conversation } from "../lib/assistant/types";

interface Props {
  open: boolean;
  conversations: Conversation[];
  activeId: string;
  onClose: () => void;
  onNew: () => void;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
}

const fmt = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export function Sidebar({ open, conversations, activeId, onClose, onNew, onSelect, onRemove }: Props) {
  const saved = conversations.filter((c) => c.messages.length > 0);
  return (
    <>
      {open && <div className="fixed inset-0 z-30 bg-slate-900/40 md:hidden" onClick={onClose} aria-hidden />}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-slate-200 bg-white transition-transform md:static md:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
        aria-label="Histórico de conversas"
      >
        <div className="flex items-center justify-between px-4 pb-2 pt-4">
          <span className="text-sm font-semibold text-slate-700">Histórico</span>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 md:hidden" aria-label="Fechar histórico">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="px-3">
          <button
            onClick={onNew}
            className="flex w-full items-center gap-2 rounded-xl border border-brand-200 bg-brand-50 px-3 py-2 text-sm font-medium text-brand-900 hover:bg-brand-100"
          >
            <MessageSquarePlus className="h-4 w-4" /> Nova conversa
          </button>
        </div>
        <nav className="mt-3 flex-1 overflow-y-auto px-2 pb-4">
          {saved.length === 0 && <p className="px-2 text-sm text-slate-400">Suas conversas aparecerão aqui.</p>}
          <ul className="space-y-1">
            {saved.map((c) => (
              <li key={c.id} className="group relative">
                <button
                  onClick={() => onSelect(c.id)}
                  className={`w-full rounded-lg px-3 py-2 pr-9 text-left text-sm ${
                    c.id === activeId ? "bg-slate-100 font-medium text-slate-900" : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <span className="block truncate">{c.title}</span>
                  <span className="text-xs text-slate-400">{fmt.format(new Date(c.updatedAt))}</span>
                </button>
                <button
                  onClick={() => onRemove(c.id)}
                  className="absolute right-2 top-2.5 rounded p-1 text-slate-400 opacity-100 hover:bg-rose-50 hover:text-rose-600 md:opacity-0 md:group-hover:opacity-100"
                  aria-label={`Apagar conversa ${c.title}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <div className="border-t border-slate-200 px-4 py-3 text-xs text-slate-400">Histórico salvo só neste navegador.</div>
      </aside>
    </>
  );
}
