import { useEffect, useMemo, useRef, useState } from "react";
import { CircleHelp, Menu, RotateCcw } from "lucide-react";
import { AboutDialog } from "./components/AboutDialog";
import { Blocks, RichText } from "./components/Blocks";
import { Composer } from "./components/Composer";
import { Sidebar } from "./components/Sidebar";
import { BRAND, INITIAL_SUGGESTIONS } from "./config/brand";
import { DATASET_META } from "./data/plaidSandboxSample";
import { useConversations } from "./hooks/useConversations";
import { answer } from "./lib/assistant/respond";
import { formatDate } from "./lib/format";
import { LocalSandboxSource } from "./services/localSandboxSource";

function Monogram({ size = "h-9 w-9 text-base" }: { size?: string }) {
  return (
    <div className={`flex ${size} shrink-0 items-center justify-center rounded-xl bg-brand-800 font-bold text-white shadow-sm`} aria-hidden>
      {BRAND.monogram}
    </div>
  );
}

function Chips({ items, onPick, disabled }: { items: string[]; onPick: (s: string) => void; disabled: boolean }) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((s) => (
        <button
          key={s}
          disabled={disabled}
          onClick={() => onPick(s)}
          className="rounded-full border border-brand-200 bg-white px-3 py-1.5 text-sm text-brand-900 transition hover:border-brand-600 hover:bg-brand-50 disabled:opacity-50"
        >
          {s}
        </button>
      ))}
    </div>
  );
}

export default function App() {
  const source = useMemo(() => new LocalSandboxSource(), []);
  const { conversations, active, startNew, select, remove, append } = useConversations();
  const [loading, setLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [active.messages.length, loading]);

  const send = async (text: string) => {
    const clean = text.trim();
    if (!clean || loading) return;
    const convId = active.id;
    append(convId, { role: "user", text: clean });
    setLoading(true);
    try {
      const [reply] = await Promise.all([answer(clean, source), new Promise((r) => setTimeout(r, 350))]);
      append(convId, { role: "assistant", blocks: reply.blocks, followUps: reply.followUps });
    } catch (err) {
      const detail = err instanceof Error ? err.message : "erro desconhecido";
      append(convId, {
        role: "assistant",
        error: true,
        blocks: [
          { kind: "text", text: "Não consegui consultar os dados agora. Nenhum valor foi inventado." },
          { kind: "notice", tone: "warning", text: `Detalhe técnico: ${detail}` },
        ],
        followUps: [clean],
      });
    } finally {
      setLoading(false);
    }
  };

  const lastAssistant = [...active.messages].reverse().find((m) => m.role === "assistant");

  return (
    <div className="flex h-dvh bg-slate-50 text-slate-900">
      <Sidebar
        open={sidebarOpen}
        conversations={conversations}
        activeId={active.id}
        onClose={() => setSidebarOpen(false)}
        onNew={() => {
          startNew();
          setSidebarOpen(false);
        }}
        onSelect={(id) => {
          select(id);
          setSidebarOpen(false);
        }}
        onRemove={remove}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Cabeçalho */}
        <header className="border-b border-slate-200 bg-white">
          <div className="flex items-center gap-3 px-3 py-2.5 sm:px-5">
            <button onClick={() => setSidebarOpen(true)} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden" aria-label="Abrir histórico">
              <Menu className="h-5 w-5" />
            </button>
            <Monogram />
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-base font-semibold leading-tight text-brand-900">{BRAND.bankName}</h1>
              <p className="truncate text-xs text-slate-500">Assistente {BRAND.assistantName} · {source.label}</p>
            </div>
            <button
              onClick={startNew}
              className="hidden items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm text-slate-600 hover:bg-slate-100 sm:flex"
              title="Nova conversa"
            >
              <RotateCcw className="h-4 w-4" /> Nova conversa
            </button>
            <button onClick={() => setAboutOpen(true)} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100" aria-label="Sobre os dados">
              <CircleHelp className="h-5 w-5" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-amber-200 bg-amber-50 px-3 py-1.5 text-xs text-amber-900 sm:px-5">
            <span className="font-semibold">{BRAND.demoBadge}</span>
            <span>Modo local (sem integração ativa) · referência {formatDate(DATASET_META.referenceDate)} · valores em US$</span>
          </div>
        </header>

        {/* Conversa */}
        <main className="flex-1 overflow-y-auto" aria-live="polite">
          <div className="mx-auto w-full max-w-3xl space-y-5 px-3 py-5 sm:px-5">
            {/* Saudação inicial */}
            <div className="flex gap-3">
              <Monogram size="h-8 w-8 text-sm" />
              <div className="min-w-0 flex-1 space-y-3">
                <div className="rounded-2xl rounded-tl-sm border border-slate-200 bg-white px-4 py-3 shadow-xs">
                  <p className="text-[15px] leading-relaxed">{BRAND.greeting}</p>
                  <p className="mt-1 text-sm text-slate-500">
                    Respondo sobre contas, saldos e transações <strong>fictícias</strong>, por categoria, período ou conta — sempre mostrando de onde veio cada número.
                  </p>
                </div>
                {active.messages.length === 0 && <Chips items={INITIAL_SUGGESTIONS} onPick={send} disabled={loading} />}
              </div>
            </div>

            {active.messages.map((m) =>
              m.role === "user" ? (
                <div key={m.id} className="flex justify-end">
                  <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-tr-sm bg-brand-800 px-4 py-2.5 text-[15px] text-white shadow-sm">
                    {m.text}
                  </div>
                </div>
              ) : (
                <div key={m.id} className="flex gap-3">
                  <Monogram size="h-8 w-8 text-sm" />
                  <div className={`min-w-0 flex-1 rounded-2xl rounded-tl-sm border bg-white px-4 py-3 text-[15px] shadow-xs ${m.error ? "border-rose-200" : "border-slate-200"}`}>
                    {m.blocks ? <Blocks blocks={m.blocks} /> : <RichText text={m.text ?? ""} />}
                  </div>
                </div>
              ),
            )}

            {loading && (
              <div className="flex gap-3" role="status">
                <Monogram size="h-8 w-8 text-sm" />
                <div className="flex items-center gap-2 rounded-2xl rounded-tl-sm border border-slate-200 bg-white px-4 py-3 text-sm text-slate-500">
                  <span className="flex gap-1">
                    <span className="h-2 w-2 animate-bounce rounded-full bg-brand-600 [animation-delay:-0.3s]" />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-brand-600 [animation-delay:-0.15s]" />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-brand-600" />
                  </span>
                  Consultando os dados…
                </div>
              </div>
            )}

            {!loading && lastAssistant?.followUps && lastAssistant.followUps.length > 0 && (
              <div className="pl-11">
                <Chips items={lastAssistant.followUps} onPick={send} disabled={loading} />
              </div>
            )}
            <div ref={endRef} />
          </div>
        </main>

        {/* Campo fixo */}
        <footer className="border-t border-slate-200 bg-slate-50/90 px-3 pb-3 pt-2 backdrop-blur sm:px-5">
          <Composer disabled={loading} onSend={send} />
          <p className="mx-auto mt-1.5 max-w-3xl text-center text-[11px] text-slate-400">
            Enter envia · Shift+Enter quebra a linha · Dados fictícios (Plaid Sandbox) · Somente leitura
          </p>
        </footer>
      </div>

      <AboutDialog open={aboutOpen} onClose={() => setAboutOpen(false)} />
    </div>
  );
}
