import type { PlaidAccount, PlaidTransaction } from "../services/types";

/** Tradução das categorias primárias (personal_finance_category.primary) da Plaid. */
export const CATEGORY_LABELS: Record<string, string> = {
  FOOD_AND_DRINK: "Alimentação e bebidas",
  TRANSPORTATION: "Transporte",
  TRAVEL: "Viagens",
  GENERAL_MERCHANDISE: "Mercadorias em geral",
  GENERAL_SERVICES: "Serviços gerais",
  ENTERTAINMENT: "Entretenimento",
  PERSONAL_CARE: "Cuidados pessoais",
  RENT_AND_UTILITIES: "Aluguel e contas",
  LOAN_PAYMENTS: "Pagamentos de empréstimos/dívidas",
  TRANSFER_OUT: "Transferências de saída",
  TRANSFER_IN: "Transferências de entrada",
  INCOME: "Renda e rendimentos",
};

/** Categorias que NÃO devem ser tratadas como consumo. */
export const NON_SPENDING = new Set(["TRANSFER_OUT", "TRANSFER_IN", "LOAN_PAYMENTS", "INCOME"]);

export const ACCOUNT_TYPE_LABELS: Record<string, string> = {
  checking: "Conta corrente",
  savings: "Poupança",
  "credit card": "Cartão de crédito",
  cd: "Depósito a prazo",
  "money market": "Mercado monetário",
};

export function categoryOf(t: PlaidTransaction): string {
  return t.personal_finance_category?.primary ?? "OTHER";
}

export function categoryLabel(primary: string): string {
  return CATEGORY_LABELS[primary] ?? "Não informado";
}

export function accountTypeLabel(a: PlaidAccount): string {
  if (a.subtype && ACCOUNT_TYPE_LABELS[a.subtype]) return ACCOUNT_TYPE_LABELS[a.subtype];
  return a.type === "credit" ? "Crédito" : a.type === "depository" ? "Depósito" : a.type;
}

export const isOutflow = (t: PlaidTransaction) => t.amount > 0;
export const isInflow = (t: PlaidTransaction) => t.amount < 0;
export const isSpending = (t: PlaidTransaction) => isOutflow(t) && !NON_SPENDING.has(categoryOf(t));

const round2 = (n: number) => Math.round(n * 100) / 100;
export const sum = (values: number[]) => round2(values.reduce((acc, v) => acc + v, 0));

export interface Totals {
  confirmedCount: number;
  pendingCount: number;
  /** Soma das saídas confirmadas (valores positivos). */
  outflows: number;
  /** Soma das entradas confirmadas, em valor absoluto (valores negativos na Plaid). */
  inflows: number;
  /** Saídas confirmadas que são consumo (exclui transferências, pagamentos de dívida e renda). */
  spending: number;
  pendingOutflows: number;
  pendingInflows: number;
}

export function totals(txs: PlaidTransaction[]): Totals {
  const confirmed = txs.filter((t) => !t.pending);
  const pending = txs.filter((t) => t.pending);
  return {
    confirmedCount: confirmed.length,
    pendingCount: pending.length,
    outflows: sum(confirmed.filter(isOutflow).map((t) => t.amount)),
    inflows: sum(confirmed.filter(isInflow).map((t) => -t.amount)),
    spending: sum(confirmed.filter(isSpending).map((t) => t.amount)),
    pendingOutflows: sum(pending.filter(isOutflow).map((t) => t.amount)),
    pendingInflows: sum(pending.filter(isInflow).map((t) => -t.amount)),
  };
}

export interface GroupRow {
  key: string;
  label: string;
  count: number;
  total: number;
}

/** Agrupa saídas CONFIRMADAS por uma chave. */
export function groupOutflows(
  txs: PlaidTransaction[],
  keyFn: (t: PlaidTransaction) => string,
  labelFn: (key: string) => string,
): GroupRow[] {
  const map = new Map<string, GroupRow>();
  for (const t of txs) {
    if (t.pending || !isOutflow(t)) continue;
    const key = keyFn(t);
    const row = map.get(key) ?? { key, label: labelFn(key), count: 0, total: 0 };
    row.count += 1;
    row.total = round2(row.total + t.amount);
    map.set(key, row);
  }
  return [...map.values()].sort((a, b) => b.total - a.total);
}

export interface BalanceSummary {
  /** Soma de "available" das contas de depósito (dinheiro que pode ser usado). */
  cashAvailable: number;
  /** Soma de "current" das contas de crédito (valor devido). */
  creditDebt: number;
  /** Soma de "available" das contas de crédito que informam esse campo (limite ainda livre). */
  creditAvailable: number;
  creditAvailableMissing: string[];
}

export function balanceSummary(accounts: PlaidAccount[]): BalanceSummary {
  const dep = accounts.filter((a) => a.type === "depository");
  const cred = accounts.filter((a) => a.type === "credit");
  return {
    cashAvailable: sum(dep.map((a) => a.balances.available ?? a.balances.current ?? 0)),
    creditDebt: sum(cred.map((a) => a.balances.current ?? 0)),
    creditAvailable: sum(cred.map((a) => a.balances.available ?? 0)),
    creditAvailableMissing: cred.filter((a) => a.balances.available === null).map((a) => a.name),
  };
}
