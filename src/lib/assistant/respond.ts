import { DATASET_META } from "../../data/plaidSandboxSample";
import type { CallTrace, FinanceDataSource, PlaidAccount, PlaidTransaction } from "../../services/types";
import {
  accountTypeLabel,
  balanceSummary,
  categoryLabel,
  categoryOf,
  groupOutflows,
  isInflow,
  isOutflow,
  isSpending,
  NON_SPENDING,
  sum,
  totals,
} from "../finance";
import { formatDate, formatMoney, formatPeriod, monthLabel, plural } from "../format";
import { parseQuery, type ParsedQuery } from "./intent";
import type { AssistantReply, Block } from "./types";

const PAGE_SIZE = 25;
const MAX_ROWS = 15;
const PERIOD_ALL = formatPeriod(DATASET_META.startDate, DATASET_META.referenceDate);

// ------------------------------------------------------------------ chamadas com rastreio

class Tracer {
  calls: CallTrace[] = [];
  constructor(private source: FinanceDataSource) {}

  async accounts(): Promise<PlaidAccount[]> {
    const res = await this.source.getAccounts();
    this.calls.push({
      endpoint: "POST /accounts/get",
      params: `access_token=•••• (item ${res.item.item_id})`,
      result: plural(res.accounts.length, "conta", "contas"),
    });
    return res.accounts;
  }

  /** Percorre todas as páginas com count/offset até atingir total_transactions (como no P07). */
  async transactions(start: string, end: string, accountIds?: string[]): Promise<PlaidTransaction[]> {
    const all: PlaidTransaction[] = [];
    let offset = 0;
    let total = Infinity;
    let guard = 0;
    while (offset < total && guard++ < 50) {
      const res = await this.source.getTransactions({
        start_date: start,
        end_date: end,
        options: { count: PAGE_SIZE, offset, account_ids: accountIds },
      });
      total = res.total_transactions;
      all.push(...res.transactions);
      this.calls.push({
        endpoint: "POST /transactions/get",
        params: `start_date=${start}, end_date=${end}, count=${PAGE_SIZE}, offset=${offset}${
          accountIds ? `, account_ids=[${accountIds.join(", ")}]` : ""
        }`,
        result: `${res.transactions.length} registros (página) · total_transactions=${total}`,
      });
      if (res.transactions.length === 0) break;
      offset += res.transactions.length;
    }
    return all;
  }
}

// ------------------------------------------------------------------ utilidades de apresentação

const TX_COLUMNS: Extract<Block, { kind: "table" }>["columns"] = [
  { key: "date", label: "Data" },
  { key: "desc", label: "Descrição" },
  { key: "account", label: "Conta" },
  { key: "category", label: "Categoria" },
  { key: "dir", label: "Direção" },
  { key: "amount", label: "Valor", align: "right" },
  { key: "status", label: "Situação" },
];

function txRows(txs: PlaidTransaction[], names: Map<string, string>) {
  return txs.map((t) => ({
    date: formatDate(t.date),
    desc: t.name,
    account: names.get(t.account_id) ?? "Não informado",
    category: categoryLabel(categoryOf(t)),
    dir: t.amount > 0 ? "Saída" : "Entrada",
    amount: formatMoney(Math.abs(t.amount), t.iso_currency_code ?? "USD"),
    status: t.pending ? "Pendente" : "Confirmada",
  }));
}

function nameMap(accounts: PlaidAccount[]) {
  return new Map(accounts.map((a) => [a.account_id, a.name]));
}

function filtersOf(q: ParsedQuery, extra: string[] = []): string[] {
  const f = [`Período: ${q.period.explicit ? q.period.label : `padrão, ${q.period.label}`}`];
  if (q.accountLabel) f.push(`Conta: ${q.accountLabel}`);
  if (q.category && !q.merchant) f.push(`Categoria: ${categoryLabel(q.category)} (${q.category})`);
  if (q.merchant) f.push(`Estabelecimento: ${q.merchant}`);
  return [...f, ...extra];
}

const pct = (part: number, whole: number) =>
  whole > 0 ? `${((part / whole) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%` : "0%";

function signNotice(): Block {
  return {
    kind: "notice",
    tone: "info",
    text: "Na Plaid, **valor positivo é saída** e **negativo é entrada**. Para facilitar, a coluna Direção mostra isso por extenso e o valor aparece sem sinal.",
  };
}

function pendingNotice(txs: PlaidTransaction[]): Block | null {
  const pend = txs.filter((t) => t.pending);
  if (!pend.length) return null;
  return {
    kind: "notice",
    tone: "warning",
    text: `${plural(pend.length, "transação pendente ficou", "transações pendentes ficaram")} **fora dos totais** (${formatMoney(
      sum(pend.filter(isOutflow).map((t) => t.amount)),
    )} em saídas pendentes). Os totais usam só transações confirmadas.`,
  };
}

const compact = (blocks: (Block | null | false | undefined)[]) => blocks.filter(Boolean) as Block[];

// ------------------------------------------------------------------ respostas

const DEFAULT_FOLLOWUPS = [
  "Consultar meus saldos",
  "Ver minhas últimas transações",
  "Gastos por categoria",
  "Resumir minhas movimentações",
];

const CURRENCY_NOTICE: Block = {
  kind: "notice",
  tone: "warning",
  text: "Os valores são preservados na moeda original da Plaid Sandbox (**USD**, ex.: `US$ 110,00`), sem conversão automática para reais (`BRL`), para não aplicar cotação implícita.",
};

function withCurrencyNotice(reply: AssistantReply, asksBrl?: boolean): AssistantReply {
  if (!asksBrl) return reply;
  const idx = reply.blocks.findIndex((b) => b.kind === "source");
  if (idx < 0) return { ...reply, blocks: [...reply.blocks, CURRENCY_NOTICE] };
  const copy = [...reply.blocks];
  copy.splice(idx, 0, CURRENCY_NOTICE);
  return { ...reply, blocks: copy };
}

export async function answer(input: string, source: FinanceDataSource): Promise<AssistantReply> {
  const q = parseQuery(input);
  const t = new Tracer(source);

  // Período fora da amostra: explica a limitação em vez de inventar dados.
  const needsTx = ["spending", "transactions", "recent", "breakdown_category", "breakdown_account", "breakdown_month", "income", "summary"];
  if (needsTx.includes(q.intent) && q.period.outOfRange) {
    return {
      blocks: [
        {
          kind: "text",
          text: `O período pedido (**${q.period.requested}**) está fora da amostra disponível. Esta demonstração só tem transações de **${PERIOD_ALL}** (data de referência ${formatDate(DATASET_META.referenceDate)}).`,
        },
        { kind: "notice", tone: "info", text: "Não vou estimar nem inventar valores para períodos sem registros." },
      ],
      followUps: ["Gastos por categoria em novembro", "Ver minhas últimas transações", "Resumir minhas movimentações"],
    };
  }

  let reply: AssistantReply;
  switch (q.intent) {
    case "greeting":
      reply = {
        blocks: [{ kind: "text", text: "Olá! Posso mostrar suas contas, saldos e transações (fictícias) e explicar seus gastos por categoria, período ou conta." }],
        followUps: ["Mostrar minhas contas", "Consultar meus saldos", "Quanto gastei com alimentação?"],
      };
      break;

    case "thanks":
      reply = { blocks: [{ kind: "text", text: "Por nada! Quer ver mais alguma coisa?" }], followUps: DEFAULT_FOLLOWUPS };
      break;

    case "help":
      reply = helpReply();
      break;

    case "write_blocked":
      reply = {
        blocks: [
          { kind: "text", text: "Sou um assistente **somente de leitura**: não faço pagamentos, Pix, transferências, contratação de crédito nem qualquer operação bancária." },
          { kind: "notice", tone: "info", text: "Nesta demonstração eu apenas consulto contas, saldos e transações fictícias e explico os números." },
        ],
        followUps: ["Consultar meus saldos", "Ver minhas últimas transações"],
      };
      break;

    case "explain_source":
      reply = sourceReply();
      break;

    case "explain_sign":
      reply = await signReply(q, t);
      break;

    case "explain_debt":
      reply = await debtReply(q, t);
      break;

    case "accounts":
      reply = await accountsReply(q, t);
      break;

    case "balances":
      reply = await balancesReply(q, t);
      break;

    case "recent":
    case "transactions":
      reply = await transactionsReply(q, t);
      break;

    case "spending":
      reply = await spendingReply(q, t);
      break;

    case "breakdown_category":
      reply = await byCategoryReply(q, t);
      break;

    case "breakdown_account":
      reply = await byAccountReply(q, t);
      break;

    case "breakdown_month":
      reply = await byMonthReply(q, t);
      break;

    case "income":
      reply = await incomeReply(q, t);
      break;

    case "summary":
      reply = await summaryReply(q, t);
      break;

    default:
      if (q.asksBrlConversion) {
        return {
          blocks: [
            CURRENCY_NOTICE,
            { kind: "text", text: "Posso mostrar seus saldos ou gastos em **dólar (US$)** com formatação brasileira (`US$ 110,00`)." },
          ],
          followUps: ["Consultar meus saldos", "Gastos por categoria", "Resumir minhas movimentações"],
        };
      }
      return {
        blocks: [
          { kind: "text", text: "Ainda não consigo responder isso com os dados disponíveis. Eu respondo apenas sobre **contas, saldos e transações** desta amostra fictícia, sem inventar números." },
          { kind: "text", text: "Experimente perguntar por categoria (ex.: alimentação, transporte, viagens), por período (ex.: novembro, últimos 30 dias) ou por conta (ex.: cartão empresarial, conta corrente)." },
        ],
        followUps: ["Quanto gastei com transporte em novembro?", "Gastos por conta", "Gastos por período", "O que você sabe responder?"],
      };
  }

  return withCurrencyNotice(reply, q.asksBrlConversion);
}

// ------------------------------------------------------------------ handlers

function helpReply(): AssistantReply {
  return {
    blocks: [
      { kind: "text", text: "Eu respondo, em português e com base só nos registros disponíveis, sobre:" },
      {
        kind: "table",
        columns: [
          { key: "topic", label: "Assunto" },
          { key: "example", label: "Exemplo de pergunta" },
          { key: "endpoint", label: "De onde vem" },
        ],
        rows: [
          { topic: "Contas", example: "Mostrar minhas contas", endpoint: "/accounts/get" },
          { topic: "Saldos, dívidas e limites", example: "Qual é o meu saldo?", endpoint: "/accounts/get" },
          { topic: "Transações", example: "Ver minhas últimas transações", endpoint: "/transactions/get" },
          { topic: "Gasto por categoria", example: "Quanto gastei com alimentação?", endpoint: "/transactions/get" },
          { topic: "Gasto por período", example: "Gastos por categoria em outubro", endpoint: "/transactions/get" },
          { topic: "Gasto por conta", example: "Quanto gastei no cartão empresarial?", endpoint: "/transactions/get" },
          { topic: "Entradas", example: "Quanto recebi no mês passado?", endpoint: "/transactions/get" },
          { topic: "Resumo", example: "Resumir minhas movimentações", endpoint: "/accounts/get + /transactions/get" },
        ],
      },
      { kind: "notice", tone: "info", text: "Não faço operações bancárias. Os dados são fictícios, no formato da Plaid Sandbox, e os valores ficam em dólar (US$)." },
    ],
    followUps: ["Gastos por conta", "Gastos por mês", "De onde vêm os dados?"],
  };
}

function sourceReply(): AssistantReply {
  return {
    blocks: [
      { kind: "text", text: "Cada resposta segue o mesmo caminho:" },
      {
        kind: "table",
        columns: [
          { key: "step", label: "Etapa" },
          { key: "what", label: "O que acontece" },
        ],
        rows: [
          { step: "1. Pergunta", what: "Você escreve em linguagem natural (ex.: “qual é o meu saldo?”)." },
          { step: "2. Intenção", what: "O assistente identifica o que foi pedido e os filtros (período, conta, categoria)." },
          { step: "3. Ferramenta", what: "Consulta a fonte: POST /accounts/get ou POST /transactions/get (formato Plaid)." },
          { step: "4. Cálculo", what: "O código soma e agrupa os registros (a IA não inventa números)." },
          { step: "5. Resposta", what: "A interface mostra texto, tabela e o quadro “De onde vem esta resposta”." },
        ],
      },
      {
        kind: "text",
        text: "**Pluggy** (MCP remoto `https://mcp.pluggy.ai/mcp`) foi usada no Codex como fonte de **documentação** (o que é Item, conta, transação, endpoints). **Plaid Sandbox** (MCP local `mcp-server-plaid`) criou um Item de teste e devolveu contas e transações **fictícias**.",
      },
      {
        kind: "notice",
        tone: "warning",
        text: "Neste app publicado os MCPs **não** estão conectados: a fonte é uma amostra local no formato da Plaid (modo demonstração). Uma integração real exige um backend com as chaves só no servidor (Etapa 2).",
      },
    ],
    followUps: ["Qual é o meu saldo?", "Por que o saldo do cartão aparece como dívida?"],
  };
}

async function signReply(_q: ParsedQuery, t: Tracer): Promise<AssistantReply> {
  const txs = await t.transactions(DATASET_META.startDate, DATASET_META.referenceDate);
  const out = txs.find((x) => x.amount > 0 && !x.pending);
  const inn = txs.find((x) => x.amount < 0 && !x.pending);
  const examples = [out, inn].filter(Boolean) as PlaidTransaction[];
  return {
    blocks: compact([
      { kind: "text", text: "Na API de transações da Plaid o sinal indica a direção do dinheiro **do ponto de vista da conta**:" },
      {
        kind: "cards",
        items: [
          { title: "amount positivo (+)", value: "Saída", hint: "compra, pagamento, transferência enviada", tone: "negative" },
          { title: "amount negativo (−)", value: "Entrada", hint: "salário, juros, pagamento recebido na fatura", tone: "positive" },
        ],
      },
      examples.length > 0 && {
        kind: "table",
        caption: "Exemplos da própria amostra",
        columns: [
          { key: "desc", label: "Descrição" },
          { key: "raw", label: "amount (bruto)", align: "right" },
          { key: "dir", label: "Interpretação" },
        ],
        rows: examples.map((x) => ({ desc: x.name, raw: String(x.amount), dir: x.amount > 0 ? "Saída" : "Entrada" })),
      },
      { kind: "notice", tone: "info", text: "Por isso, “AUTOMATIC PAYMENT - THANK” aparece negativo no cartão: é o pagamento da fatura entrando no cartão (reduz a dívida), não uma renda." },
      { kind: "source", intent: "Explicar sinal dos valores", filters: [`Período: ${PERIOD_ALL}`], calls: t.calls },
    ]),
    followUps: ["Ver minhas últimas transações", "Quanto recebi?"],
  };
}

async function debtReply(_q: ParsedQuery, t: Tracer): Promise<AssistantReply> {
  const accounts = await t.accounts();
  const credit = accounts.filter((a) => a.type === "credit");
  return {
    blocks: [
      {
        kind: "text",
        text: "Porque, em contas de **crédito**, o campo `balances.current` da Plaid representa **quanto você deve** ao banco — não dinheiro guardado. Já em contas de **depósito** (corrente e poupança), o mesmo campo é dinheiro seu.",
      },
      {
        kind: "table",
        caption: "Seus cartões nesta amostra",
        columns: [
          { key: "name", label: "Cartão" },
          { key: "current", label: "Saldo atual (current)", align: "right" },
          { key: "available", label: "Disponível (available)", align: "right" },
          { key: "reading", label: "Como ler" },
        ],
        rows: credit.map((a) => ({
          name: a.name,
          current: `${formatMoney(a.balances.current)} de dívida`,
          available: a.balances.available === null ? "Não informado" : `${formatMoney(a.balances.available)} de crédito`,
          reading:
            a.balances.available === null
              ? "Você deve esse valor; a API não informou o limite livre."
              : "Você deve o saldo; o disponível é limite que ainda pode usar, não dinheiro depositado.",
        })),
      },
      {
        kind: "notice",
        tone: "warning",
        text: "Por isso não dá para somar todas as contas como patrimônio: somar dívida do cartão com dinheiro da conta corrente daria um número sem sentido.",
      },
      {
        kind: "source",
        intent: "Explicar saldo de cartão (dívida)",
        filters: ["Contas do tipo credit"],
        calls: t.calls,
        calculation: "Leitura dos campos balances.current e balances.available por tipo de conta (type = credit).",
      },
    ],
    followUps: ["Consultar meus saldos", "Quanto gastei no cartão?"],
  };
}

async function accountsReply(_q: ParsedQuery, t: Tracer): Promise<AssistantReply> {
  const accounts = await t.accounts();
  const dep = accounts.filter((a) => a.type === "depository").length;
  const cred = accounts.filter((a) => a.type === "credit").length;
  return {
    blocks: [
      { kind: "text", text: `Encontrei **${plural(accounts.length, "conta", "contas")}** neste Item de teste:` },
      {
        kind: "table",
        columns: [
          { key: "name", label: "Conta" },
          { key: "official", label: "Nome oficial" },
          { key: "type", label: "Tipo" },
          { key: "mask", label: "Final" },
          { key: "currency", label: "Moeda" },
        ],
        rows: accounts.map((a) => ({
          name: a.name,
          official: a.official_name ?? "Não informado",
          type: accountTypeLabel(a),
          mask: a.mask ?? "Não informado",
          currency: a.balances.iso_currency_code ?? "Não informado",
        })),
      },
      {
        kind: "text",
        text: `São ${plural(dep, "conta de depósito", "contas de depósito")} (dinheiro) e ${plural(cred, "cartão de crédito", "cartões de crédito")} (onde o saldo é dívida). Um único Item (conexão) pode trazer várias contas.`,
      },
      { kind: "source", intent: "Listar contas", filters: ["Todas as contas do Item"], calls: t.calls },
    ],
    followUps: ["Consultar meus saldos", "Gastos por conta", "Por que o saldo do cartão aparece como dívida?"],
  };
}

async function balancesReply(q: ParsedQuery, t: Tracer): Promise<AssistantReply> {
  const all = await t.accounts();
  const accounts = q.accountIds ? all.filter((a) => q.accountIds!.includes(a.account_id)) : all;
  const s = balanceSummary(accounts);
  const hasDep = accounts.some((a) => a.type === "depository");
  const hasCred = accounts.some((a) => a.type === "credit");

  return {
    blocks: compact([
      { kind: "text", text: `Saldos ${q.accountLabel ? `de **${q.accountLabel}**` : "das suas contas"}, separados em dinheiro, dívida e limite:` },
      {
        kind: "cards",
        items: [
          ...(hasDep ? [{ title: "Dinheiro disponível", value: formatMoney(s.cashAvailable), hint: "Soma do “disponível” das contas de depósito", tone: "positive" as const }] : []),
          ...(hasCred ? [{ title: "Dívida nos cartões", value: formatMoney(s.creditDebt), hint: "Soma do saldo atual das contas de crédito", tone: "negative" as const }] : []),
          ...(hasCred
            ? [{
                title: "Crédito disponível",
                value: formatMoney(s.creditAvailable),
                hint: s.creditAvailableMissing.length ? `Não informado para: ${s.creditAvailableMissing.join(", ")}` : "Limite ainda livre nos cartões",
                tone: "neutral" as const,
              }]
            : []),
        ],
      },
      {
        kind: "table",
        columns: [
          { key: "name", label: "Conta" },
          { key: "type", label: "Tipo" },
          { key: "current", label: "Saldo atual", align: "right" },
          { key: "available", label: "Disponível", align: "right" },
          { key: "reading", label: "Como ler" },
        ],
        rows: accounts.map((a) => {
          const credit = a.type === "credit";
          return {
            name: a.name,
            type: accountTypeLabel(a),
            current: credit ? `${formatMoney(a.balances.current)} (dívida)` : formatMoney(a.balances.current),
            available:
              a.balances.available === null
                ? "Não informado"
                : credit
                  ? `${formatMoney(a.balances.available)} (crédito)`
                  : formatMoney(a.balances.available),
            reading: credit ? "Saldo = quanto você deve" : "Saldo = dinheiro na conta",
          };
        }),
      },
      hasCred && hasDep && {
        kind: "notice",
        tone: "warning",
        text: "Não some todas as linhas como patrimônio: no cartão, o saldo é dívida e o disponível é limite de crédito, não dinheiro depositado.",
      },
      {
        kind: "notice",
        tone: "info",
        text: `Valores em dólar (US$), como retornados pela fonte na data de referência ${formatDate(DATASET_META.referenceDate)}. Não é atualização em tempo real.`,
      },
      {
        kind: "source",
        intent: "Consultar saldos",
        filters: q.accountLabel ? [`Conta: ${q.accountLabel}`] : ["Todas as contas"],
        calls: t.calls,
        calculation: "Dinheiro = Σ balances.available (depository). Dívida = Σ balances.current (credit). Crédito = Σ balances.available (credit, quando informado).",
      },
    ]),
    followUps: ["Por que o saldo do cartão aparece como dívida?", "Ver minhas últimas transações", "Gastos por conta"],
  };
}

async function loadTx(q: ParsedQuery, t: Tracer) {
  const accounts = await t.accounts();
  const txs = await t.transactions(q.period.start, q.period.end, q.accountIds);
  return { accounts, names: nameMap(accounts), txs };
}

function applyTopicFilter(q: ParsedQuery, txs: PlaidTransaction[]) {
  if (q.merchant) return txs.filter((x) => (x.merchant_name ?? x.name).toLowerCase().includes(q.merchant!.toLowerCase()) || x.name.toLowerCase().includes(q.merchant!.toLowerCase()));
  if (q.category) return txs.filter((x) => categoryOf(x) === q.category);
  return txs;
}

async function transactionsReply(q: ParsedQuery, t: Tracer): Promise<AssistantReply> {
  const { names, txs: base } = await loadTx(q, t);
  const txs = applyTopicFilter(q, base);
  const recent = q.intent === "recent";
  const shown = recent ? txs.slice(0, 5) : txs.slice(0, MAX_ROWS);

  if (!txs.length) return emptyReply(q, t);

  const tot = totals(txs);
  return {
    blocks: compact([
      {
        kind: "text",
        text: recent
          ? `Estas são as **${shown.length} transações mais recentes**${q.accountLabel ? ` em **${q.accountLabel}**` : ""} (de ${plural(txs.length, "registro analisado", "registros analisados")} no período ${formatPeriod(q.period.start, q.period.end)}):`
          : `Encontrei **${plural(txs.length, "transação", "transações")}**${q.accountLabel ? ` em **${q.accountLabel}**` : ""} no período ${formatPeriod(q.period.start, q.period.end)}${txs.length > shown.length ? ` (mostrando as ${shown.length} mais recentes)` : ""}:`,
      },
      { kind: "table", columns: TX_COLUMNS, rows: txRows(shown, names) },
      !recent && {
        kind: "cards",
        items: [
          { title: "Saídas confirmadas", value: formatMoney(tot.outflows), tone: "negative" },
          { title: "Entradas confirmadas", value: formatMoney(tot.inflows), tone: "positive" },
          { title: "Pendentes", value: String(tot.pendingCount), hint: "fora dos totais", tone: "warning" },
        ],
      },
      signNotice(),
      pendingNotice(shown),
      {
        kind: "source",
        intent: recent ? "Últimas transações" : "Listar transações",
        filters: filtersOf(q),
        calls: t.calls,
        calculation: recent ? "Ordenação por data (mais recente primeiro) e corte nas 5 primeiras." : "Totais: Σ amount > 0 (saídas) e Σ |amount < 0| (entradas), só confirmadas.",
      },
    ]),
    followUps: ["Gastos por categoria", "Quanto gastei no cartão?", "Por que alguns valores são negativos?"],
  };
}

function emptyReply(q: ParsedQuery, t: Tracer): AssistantReply {
  return {
    blocks: [
      {
        kind: "text",
        text: `Não encontrei transações para esse pedido no período ${formatPeriod(q.period.start, q.period.end)}${q.accountLabel ? ` em ${q.accountLabel}` : ""}. Nada foi estimado.`,
      },
      { kind: "source", intent: "Consulta sem resultados", filters: filtersOf(q), calls: t.calls },
    ],
    followUps: ["Ver minhas últimas transações", "Gastos por categoria", "Resumir minhas movimentações"],
  };
}

async function spendingReply(q: ParsedQuery, t: Tracer): Promise<AssistantReply> {
  const { names, txs } = await loadTx(q, t);
  const topic = q.merchant ?? (q.category ? categoryLabel(q.category).toLowerCase() : null);
  const allSpending = sum(txs.filter((x) => !x.pending && isSpending(x)).map((x) => x.amount));

  // Sem categoria/estabelecimento: gasto total de consumo + quebra por categoria.
  if (!topic) {
    if (!txs.length) return emptyReply(q, t);
    const groups = groupOutflows(txs, categoryOf, categoryLabel);
    const spend = groups.filter((g) => !NON_SPENDING.has(g.key));
    const other = groups.filter((g) => NON_SPENDING.has(g.key));
    return {
      blocks: compact([
        {
          kind: "text",
          text: `Seus **gastos de consumo confirmados** ${q.accountLabel ? `em **${q.accountLabel}** ` : ""}no período ${formatPeriod(q.period.start, q.period.end)} somam **${formatMoney(allSpending)}** (${plural(txs.length, "registro analisado", "registros analisados")}).`,
        },
        spend.length > 0 && { kind: "bars", title: "Consumo por categoria", items: spend.map((g) => ({ label: g.label, value: g.total, display: formatMoney(g.total) })) },
        groups.length > 0 && {
          kind: "table",
          columns: [
            { key: "cat", label: "Categoria" },
            { key: "count", label: "Registros", align: "right" },
            { key: "total", label: "Saídas", align: "right" },
            { key: "consumption", label: "É consumo?" },
          ],
          rows: groups.map((g) => ({
            cat: g.label,
            count: String(g.count),
            total: formatMoney(g.total),
            consumption: NON_SPENDING.has(g.key) ? "Não (movimentação)" : "Sim",
          })),
        },
        other.length > 0 && {
          kind: "notice",
          tone: "info",
          text: `Ficaram fora do consumo: ${other.map((g) => `${g.label} (${formatMoney(g.total)})`).join("; ")}. Transferências e pagamentos de dívida movimentam dinheiro, mas não são compras.`,
        },
        pendingNotice(txs),
        {
          kind: "source",
          intent: "Gasto total (consumo)",
          filters: filtersOf(q),
          calls: t.calls,
          calculation: "Σ amount > 0 de transações confirmadas, exceto TRANSFER_OUT, TRANSFER_IN, LOAN_PAYMENTS e INCOME.",
        },
      ]),
      followUps: ["Quanto gastei com alimentação?", "Gastos por conta", "Gastos por período"],
    };
  }

  const matched = applyTopicFilter(q, txs);
  const outs = matched.filter(isOutflow);
  const confirmed = outs.filter((x) => !x.pending);
  const total = sum(confirmed.map((x) => x.amount));
  const isConsumption = !q.category || !NON_SPENDING.has(q.category) || !!q.merchant;

  if (!outs.length) return emptyReply(q, t);

  const byAccount = groupOutflows(matched, (x) => x.account_id, (id) => names.get(id) ?? id);

  return {
    blocks: compact([
      {
        kind: "text",
        text: `Com **${topic}**, você teve **${formatMoney(total)}** em saídas confirmadas no período ${formatPeriod(q.period.start, q.period.end)}${q.accountLabel ? ` (${q.accountLabel})` : ""}, em ${plural(confirmed.length, "transação confirmada", "transações confirmadas")} (de ${plural(txs.length, "registro analisado", "registros analisados")} no período).`,
      },
      {
        kind: "cards",
        items: [
          { title: "Total confirmado", value: formatMoney(total), tone: "negative" },
          { title: "Transações", value: String(confirmed.length) },
          isConsumption
            ? { title: "Peso no consumo", value: pct(total, allSpending), hint: `de ${formatMoney(allSpending)} em gastos de consumo no mesmo filtro` }
            : { title: "Atenção", value: "Não é consumo", hint: "transferência/pagamento de dívida", tone: "warning" },
        ],
      },
      byAccount.length > 1 && {
        kind: "bars",
        title: "Por conta",
        items: byAccount.map((g) => ({ label: g.label, value: g.total, display: `${formatMoney(g.total)} · ${g.count}x` })),
      },
      { kind: "table", columns: TX_COLUMNS, rows: txRows(outs.slice(0, MAX_ROWS), names) },
      pendingNotice(outs),
      {
        kind: "source",
        intent: q.merchant ? "Gasto por estabelecimento" : "Gasto por categoria",
        filters: filtersOf(q),
        calls: t.calls,
        calculation: q.merchant
          ? `Σ amount > 0 de transações confirmadas cujo merchant_name/name contém “${q.merchant}”.`
          : `Σ amount > 0 de transações confirmadas com personal_finance_category.primary = ${q.category}.`,
      },
    ]),
    followUps: ["Gastos por categoria", "Gastos por mês", "Quanto gastei com transporte?"],
  };
}

async function byCategoryReply(q: ParsedQuery, t: Tracer): Promise<AssistantReply> {
  const { txs } = await loadTx(q, t);
  if (!txs.length) return emptyReply(q, t);
  const groups = groupOutflows(txs, categoryOf, categoryLabel);
  const spend = groups.filter((g) => !NON_SPENDING.has(g.key));
  const spendTotal = sum(spend.map((g) => g.total));

  return {
    blocks: compact([
      {
        kind: "text",
        text: `Saídas confirmadas por categoria ${q.accountLabel ? `em **${q.accountLabel}** ` : ""}no período ${formatPeriod(q.period.start, q.period.end)} (${plural(txs.length, "registro analisado", "registros analisados")}). Consumo total: **${formatMoney(spendTotal)}**.`,
      },
      spend.length > 0 && { kind: "bars", title: "Consumo por categoria", items: spend.map((g) => ({ label: g.label, value: g.total, display: formatMoney(g.total) })) },
      {
        kind: "table",
        columns: [
          { key: "cat", label: "Categoria" },
          { key: "count", label: "Registros", align: "right" },
          { key: "total", label: "Saídas", align: "right" },
          { key: "share", label: "% do consumo", align: "right" },
          { key: "consumption", label: "É consumo?" },
        ],
        rows: groups.map((g) => ({
          cat: g.label,
          count: String(g.count),
          total: formatMoney(g.total),
          share: NON_SPENDING.has(g.key) ? "—" : pct(g.total, spendTotal),
          consumption: NON_SPENDING.has(g.key) ? "Não (movimentação)" : "Sim",
        })),
      },
      pendingNotice(txs),
      {
        kind: "source",
        intent: "Gasto por categoria (agrupado)",
        filters: filtersOf(q),
        calls: t.calls,
        calculation: "Agrupamento por personal_finance_category.primary das transações confirmadas com amount > 0.",
      },
    ]),
    followUps: ["Gastos por conta", "Gastos por mês", "Quanto gastei com viagens?"],
  };
}

async function byAccountReply(q: ParsedQuery, t: Tracer): Promise<AssistantReply> {
  const { accounts, txs: base } = await loadTx({ ...q, accountIds: undefined }, t);
  const txs = applyTopicFilter(q, base);
  if (!txs.length) return emptyReply(q, t);

  const rows = accounts.map((a) => {
    const own = txs.filter((x) => x.account_id === a.account_id);
    const tot = totals(own);
    return { a, tot, count: own.length };
  });

  return {
    blocks: compact([
      { kind: "text", text: `Movimentações por conta no período ${formatPeriod(q.period.start, q.period.end)}${q.category || q.merchant ? ` (filtro: ${q.merchant ?? categoryLabel(q.category!)})` : ""} (${plural(txs.length, "registro analisado", "registros analisados")}):` },
      {
        kind: "bars",
        title: "Gastos de consumo confirmados por conta",
        items: rows.filter((r) => r.tot.spending > 0).map((r) => ({ label: r.a.name, value: r.tot.spending, display: formatMoney(r.tot.spending) })),
      },
      {
        kind: "table",
        columns: [
          { key: "name", label: "Conta" },
          { key: "count", label: "Registros", align: "right" },
          { key: "spending", label: "Consumo", align: "right" },
          { key: "out", label: "Saídas (todas)", align: "right" },
          { key: "in", label: "Entradas", align: "right" },
          { key: "pending", label: "Pendentes", align: "right" },
        ],
        rows: rows.map((r) => ({
          name: r.a.name,
          count: String(r.count),
          spending: formatMoney(r.tot.spending),
          out: formatMoney(r.tot.outflows),
          in: formatMoney(r.tot.inflows),
          pending: String(r.tot.pendingCount),
        })),
      },
      { kind: "notice", tone: "info", text: "“Saídas (todas)” inclui transferências e pagamentos de fatura; “Consumo” não. Entradas no cartão são pagamentos da fatura." },
      {
        kind: "source",
        intent: "Gasto por conta",
        filters: filtersOf({ ...q, accountLabel: undefined }),
        calls: t.calls,
        calculation: "Agrupamento por account_id; totais só com transações confirmadas.",
      },
    ]),
    followUps: ["Quanto gastei no cartão empresarial?", "Gastos por categoria", "Consultar meus saldos"],
  };
}

async function byMonthReply(q: ParsedQuery, t: Tracer): Promise<AssistantReply> {
  const { txs: base } = await loadTx(q, t);
  const txs = applyTopicFilter(q, base);
  if (!txs.length) return emptyReply(q, t);

  const months = [...new Set(txs.map((x) => x.date.slice(0, 7)))].sort();
  const rows = months.map((m) => {
    const own = txs.filter((x) => x.date.startsWith(m));
    return { m, tot: totals(own), count: own.length };
  });

  return {
    blocks: compact([
      {
        kind: "text",
        text: `Mês a mês, no período ${formatPeriod(q.period.start, q.period.end)}${q.accountLabel ? ` (${q.accountLabel})` : ""}${q.category || q.merchant ? ` · filtro: ${q.merchant ?? categoryLabel(q.category!)}` : ""} (${plural(txs.length, "registro analisado", "registros analisados")}):`,
      },
      {
        kind: "bars",
        title: q.category && NON_SPENDING.has(q.category) ? "Saídas confirmadas por mês" : "Consumo confirmado por mês",
        items: rows.map((r) => {
          const v = q.category && NON_SPENDING.has(q.category) ? r.tot.outflows : r.tot.spending;
          return { label: monthLabel(`${r.m}-01`), value: v, display: formatMoney(v) };
        }),
      },
      {
        kind: "table",
        columns: [
          { key: "month", label: "Mês" },
          { key: "count", label: "Registros", align: "right" },
          { key: "spending", label: "Consumo", align: "right" },
          { key: "out", label: "Saídas (todas)", align: "right" },
          { key: "in", label: "Entradas", align: "right" },
        ],
        rows: rows.map((r) => ({
          month: monthLabel(`${r.m}-01`),
          count: String(r.count),
          spending: formatMoney(r.tot.spending),
          out: formatMoney(r.tot.outflows),
          in: formatMoney(r.tot.inflows),
        })),
      },
      { kind: "notice", tone: "info", text: `O primeiro e o último mês podem estar incompletos: a amostra vai de ${PERIOD_ALL}.` },
      pendingNotice(txs),
      { kind: "source", intent: "Gasto por mês", filters: filtersOf(q), calls: t.calls, calculation: "Agrupamento pelo mês do campo date; totais só com confirmadas." },
    ]),
    followUps: ["Gastos por categoria em novembro", "Gastos por conta", "Resumir minhas movimentações"],
  };
}

async function incomeReply(q: ParsedQuery, t: Tracer): Promise<AssistantReply> {
  const { names, txs } = await loadTx(q, t);
  const ins = txs.filter(isInflow);
  if (!ins.length) return emptyReply(q, t);
  const conf = ins.filter((x) => !x.pending);
  const income = sum(conf.filter((x) => categoryOf(x) === "INCOME").map((x) => -x.amount));
  const transfersIn = sum(conf.filter((x) => categoryOf(x) !== "INCOME").map((x) => -x.amount));

  return {
    blocks: compact([
      { kind: "text", text: `Entradas confirmadas no período ${formatPeriod(q.period.start, q.period.end)}${q.accountLabel ? ` (${q.accountLabel})` : ""} (${plural(conf.length, "entrada confirmada", "entradas confirmadas")} em ${plural(txs.length, "registro analisado", "registros analisados")}):` },
      {
        kind: "cards",
        items: [
          { title: "Renda e rendimentos", value: formatMoney(income), hint: "salário e juros (INCOME)", tone: "positive" },
          { title: "Pagamentos/transferências recebidos", value: formatMoney(transfersIn), hint: "ex.: pagamento da fatura no cartão", tone: "neutral" },
        ],
      },
      { kind: "table", columns: TX_COLUMNS, rows: txRows(ins.slice(0, MAX_ROWS), names) },
      { kind: "notice", tone: "info", text: "Entradas aparecem com valor **negativo** na Plaid. Pagamento de fatura no cartão reduz a dívida, mas não é renda." },
      {
        kind: "source",
        intent: "Entradas",
        filters: filtersOf(q),
        calls: t.calls,
        calculation: "Σ |amount| das transações confirmadas com amount < 0, separando INCOME das demais.",
      },
    ]),
    followUps: ["Gastos por mês", "Resumir minhas movimentações"],
  };
}

async function summaryReply(q: ParsedQuery, t: Tracer): Promise<AssistantReply> {
  const { names, txs } = await loadTx(q, t);
  if (!txs.length) return emptyReply(q, t);
  const tot = totals(txs);
  const groups = groupOutflows(txs, categoryOf, categoryLabel);
  const spend = groups.filter((g) => !NON_SPENDING.has(g.key));

  // Observações fundamentadas no conjunto consultado (no máximo 3).
  const obs: string[] = [];
  if (groups[0]) {
    const g = groups[0];
    obs.push(
      `**${g.label}** concentra a maior saída: ${plural(g.count, "registro soma", "registros somam")} ${formatMoney(g.total)}${NON_SPENDING.has(g.key) ? " — é movimentação, não consumo" : ""}.`,
    );
  }
  const byCount = [...spend].sort((a, b) => b.count - a.count)[0];
  if (byCount && byCount.key !== groups[0]?.key) {
    obs.push(`**${byCount.label}** é a categoria de consumo mais frequente: ${plural(byCount.count, "registro", "registros")}, ${formatMoney(byCount.total)} no total.`);
  }
  const merchants = groupOutflows(txs.filter(isSpending), (x) => x.merchant_name ?? x.name, (k) => k).sort((a, b) => b.count - a.count);
  if (merchants[0] && merchants[0].count >= 3) {
    const m = merchants[0];
    obs.push(`**${m.label}** aparece repetidamente: ${m.count} saídas confirmadas somando ${formatMoney(m.total)}. Isso mostra repetição na amostra, não comprova assinatura ou hábito real.`);
  }

  return {
    blocks: compact([
      {
        kind: "text",
        text: `Resumo de **${formatPeriod(q.period.start, q.period.end)}**${q.accountLabel ? ` (${q.accountLabel})` : ""}: ${plural(txs.length, "registro analisado", "registros analisados")} (${tot.confirmedCount} confirmados, ${tot.pendingCount} pendentes).`,
      },
      {
        kind: "cards",
        items: [
          { title: "Entradas confirmadas", value: formatMoney(tot.inflows), tone: "positive" },
          { title: "Saídas confirmadas", value: formatMoney(tot.outflows), tone: "negative", hint: "inclui transferências e pagamentos" },
          { title: "Consumo confirmado", value: formatMoney(tot.spending), hint: "sem transferências/dívidas" },
          { title: "Pendentes", value: formatMoney(tot.pendingOutflows), hint: `${tot.pendingCount} fora dos totais`, tone: "warning" },
        ],
      },
      spend.length > 0 && {
        kind: "bars",
        title: "Top 3 categorias de consumo",
        items: spend.slice(0, 3).map((g) => ({ label: g.label, value: g.total, display: formatMoney(g.total) })),
      },
      obs.length > 0 && { kind: "text", text: `**Observações**\n${obs.map((o, i) => `${i + 1}. ${o}`).join("\n")}` },
      { kind: "table", caption: "5 transações mais recentes", columns: TX_COLUMNS, rows: txRows(txs.slice(0, 5), names) },
      signNotice(),
      {
        kind: "source",
        intent: "Resumo das movimentações",
        filters: filtersOf(q),
        calls: t.calls,
        calculation: "Totais com confirmadas; consumo exclui TRANSFER_*, LOAN_PAYMENTS e INCOME; observações calculadas sobre o mesmo conjunto.",
      },
    ]),
    followUps: ["Gastos por categoria", "Gastos por conta", "Gastos por mês"],
  };
}
