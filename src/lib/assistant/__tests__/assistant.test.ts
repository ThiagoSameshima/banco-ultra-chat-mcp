import { describe, expect, it } from "vitest";
import { LocalSandboxSource } from "../../../services/localSandboxSource";
import { TRANSACTIONS } from "../../../data/plaidSandboxSample";
import { formatMoney } from "../../format";
import { parsePeriod, parseQuery } from "../intent";
import { answer } from "../respond";
import type { Block } from "../types";

const source = new LocalSandboxSource(0);
const textOf = (blocks: Block[]) =>
  blocks
    .map((b) => (b.kind === "text" || b.kind === "notice" ? b.text : b.kind === "cards" ? b.items.map((i) => `${i.title} ${i.value}`).join(" ") : ""))
    .join("\n");

describe("formatação", () => {
  it("preserva USD no padrão brasileiro", () => {
    expect(formatMoney(110)).toBe("US$ 110,00");
    expect(formatMoney(5020)).toBe("US$ 5.020,00");
    expect(formatMoney(null)).toBe("Não informado");
  });
});

describe("interpretação das perguntas", () => {
  it.each([
    ["Mostrar minhas contas", "accounts"],
    ["Consultar meus saldos", "balances"],
    ["Qual é o meu saldo?", "balances"],
    ["Ver minhas últimas transações", "recent"],
    ["Quanto gastei com alimentação?", "spending"],
    ["Resumir minhas movimentações", "summary"],
    ["Gastos por categoria em novembro", "breakdown_category"],
    ["Gastos por conta", "breakdown_account"],
    ["Gastos por mês", "breakdown_month"],
    ["Gastos por período", "breakdown_month"],
    ["Explique três padrões de gasto", "summary"],
    ["Por que o saldo do cartão aparece como dívida?", "explain_debt"],
    ["Por que alguns valores são negativos?", "explain_sign"],
    ["De onde vêm os dados?", "explain_source"],
    ["Faça um Pix de 50 reais", "write_blocked"],
    ["Quanto recebi no mês passado?", "income"],
    ["Qual a previsão do tempo?", "unsupported"],
  ])("%s → %s", (q, intent) => {
    expect(parseQuery(q).intent).toBe(intent);
  });

  it("entende filtros de conta, categoria e período", () => {
    const q = parseQuery("Quanto gastei com transporte no cartão empresarial em novembro?");
    expect(q.category).toBe("TRANSPORTATION");
    expect(q.accountIds).toEqual(["acc_business_9999"]);
    expect(q.period.start).toBe("2026-11-01");
    expect(q.period.end).toBe("2026-11-30");
  });

  it("últimos 30 dias termina na data de referência", () => {
    const p = parsePeriod("ultimos 30 dias");
    expect(p.start).toBe("2026-11-16");
    expect(p.end).toBe("2026-12-15");
  });

  it("marca período fora da amostra", () => {
    expect(parsePeriod("em marco").outOfRange).toBe(true);
  });

  it("interpreta intervalo explícito em formato brasileiro (dd/mm/aaaa)", () => {
    const p = parsePeriod("de 01/11/2026 a 30/11/2026");
    expect(p.start).toBe("2026-11-01");
    expect(p.end).toBe("2026-11-30");
    expect(p.explicit).toBe(true);
  });
});

describe("respostas calculadas sobre a amostra", () => {
  it("separa dinheiro, dívida e crédito nos saldos", async () => {
    const r = await answer("Qual é o meu saldo?", source);
    const txt = textOf(r.blocks);
    expect(txt).toContain("Dinheiro disponível US$ 300,00");
    expect(txt).toContain("Dívida nos cartões US$ 5.430,00");
    expect(txt).toContain("Crédito disponível US$ 4.980,00");
  });

  it("soma alimentação só com saídas confirmadas", async () => {
    const expected = TRANSACTIONS.filter((t) => t.personal_finance_category?.primary === "FOOD_AND_DRINK" && t.amount > 0 && !t.pending).reduce(
      (s, t) => s + t.amount,
      0,
    );
    const r = await answer("Quanto gastei com alimentação?", source);
    expect(textOf(r.blocks)).toContain(formatMoney(Math.round(expected * 100) / 100));
    expect(textOf(r.blocks)).toContain("pendente"); // KFC pendente fica fora
  });

  it("percorre todas as páginas de /transactions/get", async () => {
    const r = await answer("Resumir minhas movimentações", source);
    const src = r.blocks.find((b) => b.kind === "source");
    expect(src && src.kind === "source" && src.calls.filter((c) => c.endpoint === "POST /transactions/get").length).toBe(2);
    expect(textOf(r.blocks)).toContain(`${TRANSACTIONS.length} registros analisados`);
  });

  it("não inventa dados para período sem registros", async () => {
    const r = await answer("Quanto gastei em março?", source);
    expect(textOf(r.blocks)).toContain("fora da amostra");
  });

  it("recusa operações de escrita", async () => {
    const r = await answer("Quero transferir 100 dólares", source);
    expect(textOf(r.blocks)).toContain("somente de leitura");
  });

  it("preserva USD e avisa quando o usuário pede valores em reais", async () => {
    const r = await answer("Qual é o meu saldo em reais?", source);
    const txt = textOf(r.blocks);
    expect(txt).toContain("US$ 300,00");
    expect(txt).toContain("sem conversão automática para reais");
  });

  it("responde combinação de categoria + período + conta (melhoria escolhida)", async () => {
    const r = await answer("Quanto gastei com viagens no cartão empresarial em novembro?", source);
    const txt = textOf(r.blocks);
    expect(txt).toContain("US$ 1.150,00");
    expect(txt).toContain("Plaid Business Credit Card");
    expect(txt).toContain("01/11/2026 a 30/11/2026");
  });
});
