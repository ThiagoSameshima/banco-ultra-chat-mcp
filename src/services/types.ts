/**
 * Tipos no mesmo formato das respostas da Plaid (subconjunto dos campos).
 * Referências:
 *  - POST /accounts/get      https://plaid.com/docs/api/accounts/
 *  - POST /transactions/get  https://plaid.com/docs/api/products/transactions/
 */

export type AccountType = "depository" | "credit" | "loan" | "investment";

export interface PlaidBalances {
  /** Depository: dinheiro na conta. Credit/loan: valor devido (dívida). */
  current: number | null;
  /** Depository: valor que pode ser usado. Credit: crédito ainda disponível. */
  available: number | null;
  /** Limite de crédito (quando informado). */
  limit: number | null;
  iso_currency_code: string | null;
}

export interface PlaidAccount {
  account_id: string;
  name: string;
  official_name: string | null;
  mask: string | null;
  type: AccountType;
  subtype: string | null;
  balances: PlaidBalances;
}

export interface PlaidTransaction {
  transaction_id: string;
  account_id: string;
  /** Na Plaid: positivo = saída (dinheiro sai da conta); negativo = entrada. */
  amount: number;
  iso_currency_code: string | null;
  date: string; // YYYY-MM-DD
  name: string;
  merchant_name: string | null;
  pending: boolean;
  personal_finance_category: {
    primary: string;
    detailed: string;
  } | null;
}

export interface AccountsGetResponse {
  accounts: PlaidAccount[];
  item: { item_id: string; institution_id: string | null };
  request_id: string;
}

export interface TransactionsGetRequest {
  start_date: string;
  end_date: string;
  options?: { account_ids?: string[]; count?: number; offset?: number };
}

export interface TransactionsGetResponse {
  accounts: PlaidAccount[];
  transactions: PlaidTransaction[];
  total_transactions: number;
  item: { item_id: string; institution_id: string | null };
  request_id: string;
}

/** Registro de cada chamada feita para responder uma pergunta (o "caminho" da resposta). */
export interface CallTrace {
  endpoint: "POST /accounts/get" | "POST /transactions/get";
  params: string;
  result: string;
}

/**
 * Camada de serviços substituível (Etapa 2 da especificação).
 * Hoje: LocalSandboxSource (dados locais no formato Plaid).
 * Depois: uma implementação que chama um backend próprio, com as chaves só no servidor.
 */
export interface FinanceDataSource {
  readonly mode: "local-demo" | "plaid-sandbox-backend";
  readonly label: string;
  getAccounts(): Promise<AccountsGetResponse>;
  getTransactions(req: TransactionsGetRequest): Promise<TransactionsGetResponse>;
}
