import { Fragment, type ReactNode } from "react";
import { ChevronDown, Info, Route, TriangleAlert } from "lucide-react";
import type { Block, Tone } from "../lib/assistant/types";

/** Markdown mínimo: **negrito**, `código` e quebras de linha. */
export function RichText({ text }: { text: string }) {
  const lines = text.split("\n");
  return (
    <>
      {lines.map((line, i) => (
        <Fragment key={i}>
          {line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, j): ReactNode => {
            if (part.startsWith("**") && part.endsWith("**")) return <strong key={j}>{part.slice(2, -2)}</strong>;
            if (part.startsWith("`") && part.endsWith("`"))
              return (
                <code key={j} className="rounded bg-brand-50 px-1 py-0.5 font-mono text-[0.85em] text-brand-900">
                  {part.slice(1, -1)}
                </code>
              );
            return <Fragment key={j}>{part}</Fragment>;
          })}
          {i < lines.length - 1 && <br />}
        </Fragment>
      ))}
    </>
  );
}

const toneClass: Record<Tone, string> = {
  positive: "text-emerald-700",
  negative: "text-rose-700",
  neutral: "text-slate-800",
  warning: "text-amber-700",
};

function BlockView({ block }: { block: Block }) {
  switch (block.kind) {
    case "text":
      return (
        <p className="leading-relaxed text-slate-800">
          <RichText text={block.text} />
        </p>
      );

    case "cards":
      return (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {block.items.map((c, i) => (
            <div key={i} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 shadow-xs">
              <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{c.title}</div>
              <div className={`mt-0.5 text-lg font-semibold tabular-nums ${toneClass[c.tone ?? "neutral"]}`}>{c.value}</div>
              {c.hint && <div className="mt-0.5 text-xs text-slate-500">{c.hint}</div>}
            </div>
          ))}
        </div>
      );

    case "table":
      return (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          {block.caption && <div className="border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600">{block.caption}</div>}
          <div className="overflow-x-auto">
            <table className="w-full min-w-max text-sm">
              <thead>
                <tr className="bg-brand-50 text-left text-xs uppercase tracking-wide text-brand-900">
                  {block.columns.map((c) => (
                    <th key={c.key} className={`whitespace-nowrap px-3 py-2 font-semibold ${c.align === "right" ? "text-right" : ""}`}>
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((r, i) => (
                  <tr key={i} className="border-t border-slate-100 odd:bg-white even:bg-slate-50/60">
                    {block.columns.map((c) => (
                      <td
                        key={c.key}
                        className={`whitespace-nowrap px-3 py-2 text-slate-700 ${c.align === "right" ? "text-right tabular-nums" : ""} ${
                          r[c.key] === "Não informado" ? "italic text-slate-400" : ""
                        } ${r[c.key] === "Pendente" ? "font-medium text-amber-700" : ""}`}
                      >
                        {r[c.key]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {block.footnote && <div className="border-t border-slate-200 px-3 py-2 text-xs text-slate-500">{block.footnote}</div>}
        </div>
      );

    case "bars": {
      const max = Math.max(...block.items.map((i) => i.value), 0.01);
      return (
        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{block.title}</div>
          <ul className="space-y-2">
            {block.items.map((it, i) => (
              <li key={i}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="truncate text-slate-700">{it.label}</span>
                  <span className="shrink-0 font-medium tabular-nums text-slate-900">{it.display}</span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-slate-100" role="presentation">
                  <div className="h-2 rounded-full bg-brand-600" style={{ width: `${Math.max(2, (it.value / max) * 100)}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      );
    }

    case "notice": {
      const warn = block.tone === "warning";
      const Icon = warn ? TriangleAlert : Info;
      return (
        <div
          className={`flex gap-2 rounded-xl border px-3 py-2 text-sm ${
            warn ? "border-amber-200 bg-amber-50 text-amber-900" : "border-brand-100 bg-brand-50 text-brand-900"
          }`}
        >
          <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <p>
            <RichText text={block.text} />
          </p>
        </div>
      );
    }

    case "source":
      return (
        <details className="group rounded-xl border border-dashed border-slate-300 bg-slate-50 text-sm">
          <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-slate-600 hover:text-slate-900">
            <Route className="h-4 w-4" aria-hidden />
            <span className="font-medium">De onde vem esta resposta</span>
            <span className="text-xs text-slate-400">· {block.calls.length ? `${block.calls.length} chamada(s)` : "sem chamadas"}</span>
            <ChevronDown className="ml-auto h-4 w-4 transition group-open:rotate-180" aria-hidden />
          </summary>
          <div className="space-y-2 border-t border-slate-200 px-3 py-2 text-slate-700">
            <div>
              <span className="font-semibold">Intenção:</span> {block.intent}
            </div>
            {block.filters.length > 0 && (
              <div>
                <span className="font-semibold">Filtros:</span> {block.filters.join(" · ")}
              </div>
            )}
            {block.calls.length > 0 && (
              <ol className="list-decimal space-y-1 pl-5">
                {block.calls.map((c, i) => (
                  <li key={i}>
                    <code className="font-mono text-xs text-brand-900">{c.endpoint}</code>{" "}
                    <span className="text-xs text-slate-500">({c.params})</span> → <span className="text-xs">{c.result}</span>
                  </li>
                ))}
              </ol>
            )}
            {block.calculation && (
              <div>
                <span className="font-semibold">Cálculo:</span> {block.calculation}
              </div>
            )}
            <div className="text-xs text-slate-500">
              Fonte: amostra local no formato da Plaid Sandbox (modo demonstração, sem rede e sem credenciais).
            </div>
          </div>
        </details>
      );
  }
}

export function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <div className="space-y-3">
      {blocks.map((b, i) => (
        <BlockView key={i} block={b} />
      ))}
    </div>
  );
}
