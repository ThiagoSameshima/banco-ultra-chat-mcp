import { X } from "lucide-react";
import { BRAND } from "../config/brand";
import { DATASET_META } from "../data/plaidSandboxSample";
import { formatDate, formatPeriod } from "../lib/format";

export function AboutDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="about-title"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id="about-title" className="text-lg font-semibold text-slate-900">
            Sobre os dados
          </h2>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100" aria-label="Fechar">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="mt-3 space-y-3 text-sm leading-relaxed text-slate-700">
          <p>
            <strong>{BRAND.bankName}</strong> é uma demonstração educacional de IA, MCP e APIs financeiras. A marca é só da interface.
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <strong>Modo atual:</strong> local. Uma amostra <strong>fictícia</strong> no formato da Plaid Sandbox (4 contas e 33
              transações) roda no navegador. Nenhuma API real é chamada e nenhuma credencial é pedida.
            </li>
            <li>
              <strong>Período:</strong> {formatPeriod(DATASET_META.startDate, DATASET_META.referenceDate)} · data de referência{" "}
              {formatDate(DATASET_META.referenceDate)}.
            </li>
            <li>
              <strong>Moeda:</strong> dólar americano (US$), preservado como na origem. Sem conversão para reais.
            </li>
            <li>
              <strong>Pluggy</strong> (MCP remoto) foi usada como fonte de documentação; <strong>Plaid Sandbox</strong> (MCP local)
              forneceu dados de teste no Codex.
            </li>
            <li>A Plaid Sandbox é um laboratório: não representa o Open Finance brasileiro, que exige consentimento e segurança.</li>
            <li>Somente leitura: sem pagamentos, transferências ou contratação de crédito.</li>
          </ul>
          <p className="rounded-xl bg-brand-50 p-3 text-brand-900">
            Cada resposta tem o quadro <strong>“De onde vem esta resposta”</strong>, com a intenção identificada, os filtros, os endpoints
            consultados e o cálculo feito.
          </p>
        </div>
      </div>
    </div>
  );
}
