import { ACCOUNTS, DATASET_META, TRANSACTIONS } from "../data/plaidSandboxSample";
import type {
  AccountsGetResponse,
  FinanceDataSource,
  TransactionsGetRequest,
  TransactionsGetResponse,
} from "./types";

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
const requestId = () => `local-${Math.random().toString(36).slice(2, 10)}`;

/**
 * Fonte de dados LOCAL que imita /accounts/get e /transactions/get da Plaid.
 * Nenhuma chamada de rede, nenhuma credencial. Serve para a Etapa 1 (frontend demonstrável).
 * Inclui paginação por count/offset, como na API real, para que a lógica do app já
 * percorra todas as páginas (igual ao prompt P07 do guia).
 */
export class LocalSandboxSource implements FinanceDataSource {
  readonly mode = "local-demo" as const;
  readonly label = "Modo local · amostra fictícia no formato Plaid";

  constructor(private latencyMs = 120) {}

  async getAccounts(): Promise<AccountsGetResponse> {
    await delay(this.latencyMs);
    return {
      accounts: structuredClone(ACCOUNTS),
      item: { item_id: DATASET_META.itemId, institution_id: null },
      request_id: requestId(),
    };
  }

  async getTransactions(req: TransactionsGetRequest): Promise<TransactionsGetResponse> {
    await delay(this.latencyMs);
    if (req.start_date > req.end_date) {
      throw new Error("INVALID_FIELD: start_date deve ser anterior ou igual a end_date");
    }
    const count = Math.min(Math.max(req.options?.count ?? 100, 1), 500);
    const offset = Math.max(req.options?.offset ?? 0, 0);
    const accountIds = req.options?.account_ids;

    const filtered = TRANSACTIONS.filter(
      (t) =>
        t.date >= req.start_date &&
        t.date <= req.end_date &&
        (!accountIds || accountIds.includes(t.account_id)),
    ).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

    const accounts = accountIds ? ACCOUNTS.filter((a) => accountIds.includes(a.account_id)) : ACCOUNTS;

    return {
      accounts: structuredClone(accounts),
      transactions: structuredClone(filtered.slice(offset, offset + count)),
      total_transactions: filtered.length,
      item: { item_id: DATASET_META.itemId, institution_id: null },
      request_id: requestId(),
    };
  }
}
