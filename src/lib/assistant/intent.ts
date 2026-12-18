import { DATASET_META } from "../../data/plaidSandboxSample";
import { addDays, dateToIso, formatPeriod, isoToDate, lastDayOfMonth, MONTHS_PT } from "../format";

export type IntentName =
  | "greeting"
  | "thanks"
  | "help"
  | "write_blocked"
  | "explain_source"
  | "explain_sign"
  | "explain_debt"
  | "summary"
  | "breakdown_month"
  | "breakdown_account"
  | "breakdown_category"
  | "income"
  | "spending"
  | "balances"
  | "accounts"
  | "transactions"
  | "recent"
  | "unsupported";

export interface Period {
  start: string;
  end: string;
  label: string;
  explicit: boolean;
  outOfRange?: boolean;
  clamped?: boolean;
  requested?: string;
}

export interface ParsedQuery {
  intent: IntentName;
  normalized: string;
  period: Period;
  accountIds?: string[];
  accountLabel?: string;
  category?: string;
  merchant?: string;
  asksBrlConversion?: boolean;
}

export const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’']/g, "'")
    .replace(/\s+/g, " ")
    .trim();

// ----------------------------------------------------------------- período

export function parsePeriod(n: string, ref = DATASET_META.referenceDate, min = DATASET_META.startDate): Period {
  const def: Period = { start: min, end: ref, label: `últimos 90 dias (${formatPeriod(min, ref)})`, explicit: false };
  const [refY, refM] = ref.split("-").map(Number);
  let start: string | undefined;
  let end: string | undefined;
  let label = "";

  let m: RegExpMatchArray | null;
  if ((m = n.match(/ultim[oa]s?\s+(\d{1,3})\s+dias?/))) {
    const days = Math.max(1, Number(m[1]));
    start = addDays(ref, -(days - 1));
    end = ref;
    label = `últimos ${days} dias`;
  } else if ((m = n.match(/ultim[oa]s?\s+(\d{1,2})\s+mes(es)?/))) {
    const months = Math.max(1, Number(m[1]));
    const dt = isoToDate(ref);
    dt.setUTCMonth(dt.getUTCMonth() - months);
    start = addDays(dateToIso(dt), 1);
    end = ref;
    label = `últimos ${months} ${months === 1 ? "mês" : "meses"}`;
  } else if (/(ultima|esta|nesta|essa|nessa) semana|ultimos sete dias/.test(n)) {
    start = addDays(ref, -6);
    end = ref;
    label = "últimos 7 dias";
  } else if (/(este|esse|neste|nesse) mes|mes atual/.test(n)) {
    start = `${ref.slice(0, 7)}-01`;
    end = ref;
    label = `este mês`;
  } else if (/mes passado|ultimo mes|mes anterior/.test(n)) {
    const y = refM === 1 ? refY - 1 : refY;
    const mm = refM === 1 ? 12 : refM - 1;
    start = `${y}-${String(mm).padStart(2, "0")}-01`;
    end = lastDayOfMonth(y, mm);
    label = `mês passado (${MONTHS_PT[mm - 1]})`;
  } else if (/\bhoje\b/.test(n)) {
    start = end = ref;
    label = "hoje";
  } else if (/\bontem\b/.test(n)) {
    start = end = addDays(ref, -1);
    label = "ontem";
  } else if ((m = n.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(20\d{2}))?\s*(?:a|ate|e|-)\s*(\d{1,2})\/(\d{1,2})(?:\/(20\d{2}))?\b/))) {
    const [, d1, m1, y1, d2, m2, y2] = m;
    const mm1 = Number(m1);
    const mm2 = Number(m2);
    const dd1 = Number(d1);
    const dd2 = Number(d2);
    if (mm1 >= 1 && mm1 <= 12 && mm2 >= 1 && mm2 <= 12 && dd1 >= 1 && dd1 <= 31 && dd2 >= 1 && dd2 <= 31) {
      const year1 = Number(y1 ?? y2 ?? refY);
      const year2 = Number(y2 ?? y1 ?? refY);
      const sIso = `${year1}-${String(mm1).padStart(2, "0")}-${String(dd1).padStart(2, "0")}`;
      const eIso = `${year2}-${String(mm2).padStart(2, "0")}-${String(dd2).padStart(2, "0")}`;
      start = sIso <= eIso ? sIso : eIso;
      end = sIso <= eIso ? eIso : sIso;
      label = "intervalo informado";
    }
  } else {
    const monthsNorm = MONTHS_PT.map(normalize);
    const idx = monthsNorm.findIndex((name) => new RegExp(`\\b${name}\\b`).test(n));
    if (idx >= 0) {
      const mm = idx + 1;
      const yearMatch = n.match(/\b(20\d{2})\b/);
      const y = yearMatch ? Number(yearMatch[1]) : mm <= refM ? refY : refY - 1;
      start = `${y}-${String(mm).padStart(2, "0")}-01`;
      end = lastDayOfMonth(y, mm);
      label = `${MONTHS_PT[idx]} de ${y}`;
    }
  }

  if (!start || !end) return def;

  const requested = formatPeriod(start, end);
  if (end < min || start > ref) {
    return { start, end, label, explicit: true, outOfRange: true, requested };
  }
  const clamped = start < min || end > ref;
  const s = start < min ? min : start;
  const e = end > ref ? ref : end;
  return { start: s, end: e, label: `${label} (${formatPeriod(s, e)})`, explicit: true, clamped, requested };
}

// ----------------------------------------------------------------- conta

export function parseAccounts(n: string): { ids: string[]; label: string } | undefined {
  if (/empresarial|business|corporativo|\bpj\b/.test(n)) {
    return { ids: ["acc_business_9999"], label: "Plaid Business Credit Card" };
  }
  if (/cartao (de credito )?pessoal|\bcredit card\b|final 3333|\b3333\b/.test(n)) {
    return { ids: ["acc_credit_3333"], label: "Plaid Credit Card" };
  }
  if (/cart(ao|oes)/.test(n)) {
    return { ids: ["acc_credit_3333", "acc_business_9999"], label: "cartões de crédito (pessoal e empresarial)" };
  }
  if (/conta corrente|\bcorrente\b|checking|final 0000/.test(n)) {
    return { ids: ["acc_checking_0000"], label: "Plaid Checking" };
  }
  if (/poupanca|saving|final 1111/.test(n)) {
    return { ids: ["acc_saving_1111"], label: "Plaid Saving" };
  }
  return undefined;
}

// ----------------------------------------------------------------- categoria / estabelecimento

const CATEGORY_KEYWORDS: [RegExp, string][] = [
  [/aliment|comida|restaurante|lanche|lanchonete|fast ?food|refeic|cafe\b|cafeteria|bebida|delivery/, "FOOD_AND_DRINK"],
  [/transporte|corrida|mobilidade|taxi|carro de aplicativo/, "TRANSPORTATION"],
  [/viage|passage|hotel|hospedage|aere|voo/, "TRAVEL"],
  [/mercadoria|eletronic|loja|artigos? esportiv|bicicleta/, "GENERAL_MERCHANDISE"],
  [/servicos?|consultoria/, "GENERAL_SERVICES"],
  [/entretenimento|streaming|musica|assinatura|lazer/, "ENTERTAINMENT"],
  [/academia|cuidados? pessoa|escalada|ginastica|fitness/, "PERSONAL_CARE"],
  [/aluguel|luz|energia|eletricidade|\bgas\b|agua|contas da casa|contas de consumo|utilidades/, "RENT_AND_UTILITIES"],
  [/pagamentos? de (emprestimo|divida|fatura|cartao)|emprestimos?/, "LOAN_PAYMENTS"],
  [/transferencias?( de saida)?|investimento|\bcd\b|deposito a prazo/, "TRANSFER_OUT"],
];

const MERCHANTS: [RegExp, string][] = [
  [/\buber\b/, "Uber"],
  [/starbucks/, "Starbucks"],
  [/\bkfc\b/, "KFC"],
  [/mc ?donald/, "McDonald's"],
  [/spotify/, "Spotify"],
  [/united/, "United Airlines"],
  [/tectra/, "Tectra Inc"],
  [/marriott/, "Marriott"],
  [/sparkfun/, "SparkFun"],
  [/madison/, "Madison Bicycle Shop"],
  [/touchstone/, "Touchstone"],
];

export function parseCategory(n: string): string | undefined {
  return CATEGORY_KEYWORDS.find(([re]) => re.test(n))?.[1];
}

export function parseMerchant(n: string): string | undefined {
  return MERCHANTS.find(([re]) => re.test(n))?.[1];
}

// ----------------------------------------------------------------- intenção

export function parseQuery(input: string): ParsedQuery {
  const n = normalize(input);
  const period = parsePeriod(n);
  const acc = parseAccounts(n);
  const merchant = parseMerchant(n);
  // "Por categoria" não define uma categoria específica.
  const category = /por categoria|categorias/.test(n) ? undefined : parseCategory(n);

  const asksBrlConversion = /\bem reais\b|\bpara reais\b|\bbrl\b|r\$|converter|conversao|cotacao|cambio/.test(n);

  const base = {
    normalized: n,
    period,
    accountIds: acc?.ids,
    accountLabel: acc?.label,
    category,
    merchant,
    asksBrlConversion,
  };
  const is = (re: RegExp) => re.test(n);

  let intent: IntentName = "unsupported";

  if (is(/\b(pagar|pague|transferir|transfira|enviar dinheiro|envie|mande|contratar|contrate|investir|invista|sacar|saque|bloquear|cancelar)\b|fazer (um |uma )?(pix|transferencia|pagamento)|faca (um |uma )?(pix|transferencia|pagamento)/)) {
    intent = "write_blocked";
  } else if (n.length < 30 && is(/^(oi|ola|opa|bom dia|boa tarde|boa noite|e ai|hey|hello|hi)\b/)) {
    intent = "greeting";
  } else if (is(/obrigad|valeu|agradeco|show de bola/)) {
    intent = "thanks";
  } else if (is(/de onde vem|de onde vieram|\bfontes?\b|origem dos dados|\bmcp\b|pluggy|plaid(?! (checking|saving|credit|business))|endpoint|caminho d[ao]|como (voce )?(sabe|calcula|chegou)/)) {
    intent = "explain_source";
  } else if (is(/ajuda|o que voce (faz|sabe|consegue|responde)|como funciona|exemplos?|comandos|o que posso perguntar/)) {
    intent = "help";
  } else if (is(/\bsinal\b|sinais|positivo|negativo/)) {
    intent = "explain_sign";
  } else if (is(/divida|devedor|\bdevo\b|devendo/) && is(/por ?que|porque|significa|entender|explica|como assim|o que e/)) {
    intent = "explain_debt";
  } else if (is(/saldo do cartao|saldo dos cartoes/) && is(/por ?que|porque|significa|explica/)) {
    intent = "explain_debt";
  } else if (is(/resum|visao geral|panorama|balanco geral|como estou|padroes|padrao de gasto|tres padroes|observac/)) {
    intent = "summary";
  } else if (is(/por mes|mensal|mes a mes|cada mes|por periodo|evolucao/)) {
    intent = "breakdown_month";
  } else if (is(/por conta|cada conta|entre as contas|por cartao|cada cartao/)) {
    intent = "breakdown_account";
  } else if (is(/por categoria|categorias|onde (eu )?(mais )?gastei|com o que (eu )?(mais )?gastei|maiores gastos|principais gastos|em que (eu )?gastei/)) {
    intent = "breakdown_category";
  } else if (is(/entradas?\b|recebi|recebimentos?|receitas?|salario|\brenda\b|rendimentos?|ganhei|juros/)) {
    intent = "income";
  } else if (is(/gast|despes|saidas?\b|consum|paguei|custou|quanto (foi|deu)/)) {
    intent = "spending";
  } else if (category === "RENT_AND_UTILITIES" && is(/conta/)) {
    intent = "spending";
  } else if (is(/saldo|quanto (eu )?tenho|disponivel|patrimonio|dinheiro|limite|dividas?|devendo|fatura/)) {
    intent = "balances";
  } else if (is(/transac|extrato|movimenta|lancamento|compras|historico|ultimas|recentes|o que (eu )?comprei/)) {
    const hasFilters = period.explicit || acc || category || merchant;
    intent = hasFilters && !is(/ultimas|recentes|mais novas/) ? "transactions" : "recent";
  } else if (is(/\bcontas?\b|cartoes|meus produtos|quais (sao )?(as )?minhas/)) {
    intent = "accounts";
  } else if (category || merchant) {
    intent = "spending";
  }

  return { intent, ...base };
}
