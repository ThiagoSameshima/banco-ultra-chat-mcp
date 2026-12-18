# Especificação OpenSpec para o Lovable — Banco Ultra

Este documento reúne:
1. A especificação estruturada no formato **OpenSpec** (páginas 25 a 28 do Guia Prático, personalizada para o cenário de **App de Banco — Banco Ultra**, mais a melhoria escolhida de **gasto por categoria, período e conta**).
2. O **prompt pronto para copiar e colar** no Lovable (recomenda-se enviar primeiro no **modo Chat** para alinhar dúvidas e depois gerar e publicar).
3. O prompt **P09** para revisar a prévia antes de publicar.
4. O registro do que foi ajustado após a primeira versão.

---

## 1. Prompt OpenSpec (Pronto para Copiar no Lovable)

````markdown
# OpenSpec: Banco Ultra — Assistente Financeiro Conversacional (Etapa 1 + Melhoria de Filtros)

## 1. Objetivo e Contexto
Crie uma aplicação web chamada **Banco Ultra**, um app de banco digital focado em conversa em que o assistente **Ultra** responde em português brasileiro sobre contas, saldos, transações e padrões de gasto em linguagem simples.
- Trata-se de uma demonstração educacional de IA, MCP e APIs financeiras.
- Todos os registros bancários são **fictícios**, estruturados no formato da **Plaid Sandbox** (`POST /accounts/get` e `POST /transactions/get`).
- **Banco Ultra** é apenas a marca da interface. A origem fictícia dos dados (Plaid Sandbox) continua identificada com transparência.
- Contexto prévio: no Codex, a **Pluggy** (`https://mcp.pluggy.ai/mcp`) foi consultada como fonte de documentação e a **Plaid Sandbox** (`mcp-server-plaid`) forneceu dados fictícios. Como servidores MCP locais não ficam conectados automaticamente a um web app publicado, comece pela **Etapa 1 (frontend demonstrável local)** separada por uma camada de serviços substituível para futura **Etapa 2 (backend próprio)**.

## 2. Identidade Visual e Experiência (UX)
- **Marca:** Banco Ultra | **Assistente:** Ultra | **Monograma:** `U` | **Idioma:** Português brasileiro (`pt-BR`).
- **Estilo:** Banco digital simples, limpo e acolhedor, com paleta em verde profundo (`#0f4a30` / `#17613f`), branco e cinza claro, boa legibilidade, números tabulares e layout responsivo para desktop e celular.
- **Foco em conversa:** interface de chat (não criar landing page promocional).
- **Selo fixo de honestidade:** manter visível no cabeçalho `"Demonstração · Dados fictícios"` e `"Modo local (sem integração ativa)"`, informando a data de referência e a moeda (`US$`). Nunca exibir `"Conectado"` a uma API que não esteja efetivamente integrada.
- **Saudação inicial:** `"Olá! Sou o Ultra. O que você quer entender sobre suas finanças?"`
- **Sugestões clicáveis (enviam perguntas reais):**
  1. `Mostrar minhas contas`
  2. `Consultar meus saldos`
  3. `Ver minhas últimas transações`
  4. `Quanto gastei com alimentação?`
  5. `Resumir minhas movimentações`
  6. `Gastos por categoria em novembro`
  7. `Gastos por conta`
  8. `Gastos por período`
  9. `Quanto gastei no cartão nos últimos 30 dias?`
  10. `Por que o saldo do cartão aparece como dívida?`
- **Interação do chat:** campo de mensagem fixo no rodapé, botão de envio, bloqueio de mensagens vazias, `Enter` envia, `Shift+Enter` quebra linha, indicador de carregamento, tratamento claro de erros, botão `Nova conversa` e barra lateral com `Histórico` persistido localmente no navegador.
- **Respostas ricas:** cartões de resumo, tabelas roláveis no celular, gráficos horizontais simples em barras, avisos contextuais e um bloco expansível **"De onde vem esta resposta"** mostrando intenção, filtros aplicados, endpoints simulados (`POST /accounts/get` / `POST /transactions/get` com paginação `count`/`offset`) e fórmula do cálculo.

## 3. Funcionalidades Obrigatórias + Melhoria Escolhida
1. Listar contas, nomes oficiais, tipos, finais (`mask`) e moedas.
2. Mostrar saldo atual (`current`) e disponível (`available`) por conta.
3. Separar explicitamente **dinheiro disponível** (contas `depository`), **dívidas** (`current` em contas `credit`) e **limites de crédito disponíveis** (`available` em contas `credit`).
4. Mostrar as 5 transações mais recentes.
5. Resumir movimentações do período com até 3 observações/padrões fundamentados nos registros.
6. **[Melhoria Escolhida] Consultas combinadas de gasto por categoria, período e conta:**
   - Filtrar e agrupar gastos por **categoria** (alimentação, transporte, viagens, mercadorias, serviços, entretenimento, cuidados pessoais, aluguel e contas) e por **estabelecimento** (ex.: Uber, Starbucks, KFC, Spotify, United Airlines);
   - Filtrar e comparar por **período** (mês específico como outubro/novembro/dezembro, mês passado, este mês, últimos `N` dias, última semana, intervalos `dd/mm/aaaa a dd/mm/aaaa` e visão mês a mês / por período);
   - Filtrar e comparar por **conta** (conta corrente, poupança, cartão pessoal, cartão empresarial, todos os cartões, ou comparativo entre contas);
   - Suportar combinações naturais (ex.: `"Quanto gastei com viagens no cartão empresarial em novembro?"`).
7. Responder perguntas conceituais do laboratório: `"Por que o saldo do cartão aparece como dívida?"`, `"Por que alguns valores são negativos?"` e `"De onde vêm os dados?"`.
8. Bloquear qualquer operação bancária de escrita (Pix, pagamentos, transferências, contratação de crédito), explicando que o assistente é somente de leitura.

## 4. Regras Estritas dos Dados e das Respostas
- **Moeda:** preservar `USD` com formatação brasileira (`"US$ 110,00"`). Não converter para reais (`BRL`) sem conversão explicitamente implementada; se o usuário pedir valores em reais, avisar que a moeda original foi preservada para não aplicar câmbio implícito.
- **Sinais na Plaid:** `amount > 0` é **saída**; `amount < 0` é **entrada**. Explicar essa convenção com clareza.
- **Pendentes vs. confirmadas:** transações com `pending: true` aparecem identificadas na tabela, mas ficam **fora dos totais confirmados**.
- **Consumo vs. movimentação:** não tratar transferências (`TRANSFER_OUT`, `TRANSFER_IN`) nem pagamento de fatura/dívida (`LOAN_PAYMENTS`) como gasto de consumo.
- **Campos ausentes:** exibir valores `null` como `"Não informado"`.
- **Rastreabilidade:** toda resposta sobre transações deve informar o **período consultado** e a **quantidade de registros analisados**.
- **Zero alucinação:** o código calcula todos os totais sobre a amostra carregada. Para períodos sem dados ou perguntas fora de escopo, informar a limitação sem inventar números e sugerir perguntas válidas.

## 5. Amostra de Dados da Etapa 1 (`FinanceDataSource`)
Implementar uma interface `FinanceDataSource` (`getAccounts`, `getTransactions` com `start_date`, `end_date`, `account_ids`, `count`, `offset`) e a classe `LocalSandboxSource` sem pedir credenciais:
- **Plaid Checking** (`depository` / `checking`, final `0000`): saldo `110,00`, disponível `100,00` USD.
- **Plaid Saving** (`depository` / `savings`, final `1111`): saldo `210,00`, disponível `200,00` USD.
- **Plaid Credit Card** (`credit` / `credit card`, final `3333`): saldo `410,00` (dívida), disponível `null` (`"Não informado"`).
- **Plaid Business Credit Card** (`credit` / `credit card`, final `9999`): saldo `5.020,00` (dívida), disponível `4.980,00` (crédito).
- Criar cerca de 30 a 35 transações coerentes distribuídas em 90 dias até a data de referência (`17/09/2026 a 15/12/2026`), incluindo entradas (`INCOME`), transferências (`TRANSFER_OUT`, `TRANSFER_IN`), pagamento de cartão (`LOAN_PAYMENTS`), compras em múltiplas categorias e 2 transações `pending: true`. Não afirmar que esta amostra local equivale às 14 contas e 48 transações do ensaio do Codex.

## 6. Preparação para a Etapa 2 (Documentada na Arquitetura)
Manter `LocalSandboxSource` isolada atrás de `FinanceDataSource` para que, na Etapa 2, um backend próprio consulte `https://sandbox.plaid.com` (`POST /accounts/get` e `POST /transactions/get`) guardando `PLAID_CLIENT_ID`, `PLAID_SECRET` e `PLAID_ACCESS_TOKEN` exclusivamente em segredos do servidor — nunca no navegador nem no chat.

## 7. Critérios de Aceite
- [ ] Marca Banco Ultra, monograma U e chat como foco principal.
- [ ] Responsivo e legível em desktop e celular.
- [ ] Envio por botão e `Enter` (`Shift+Enter` quebra linha) e bloqueio de mensagem vazia.
- [ ] Sugestões clicáveis, nova conversa e histórico funcionando.
- [ ] Dinheiro disponível (`US$ 300,00`), dívida nos cartões (`US$ 5.430,00`) e crédito disponível (`US$ 4.980,00`) separados.
- [ ] Perguntas por categoria, período e conta (isoladas e combinadas) calculadas com exatidão sobre a amostra.
- [ ] Transações pendentes e transferências separadas do consumo confirmado.
- [ ] Perguntas fora da amostra ou de escrita bancária tratadas sem inventar números.
- [ ] Modo local claramente diferenciado de integração ativa e zero credenciais no frontend.

Comece pela **Etapa 1**. Ao entregar a prévia, explique objetivamente o que já funciona e o que falta para ativar a Etapa 2.
````

---

## 2. Prompt P09 — Revisão da Prévia no Lovable

Depois que a primeira versão for gerada, envie este prompt para revisar antes de publicar:

```text
Revise o Banco Ultra usando a especificação anterior. Teste o envio de mensagens, as sugestões clicáveis, contas, saldos, transações, consultas combinadas por categoria, período e conta, cálculos, nova conversa e histórico no desktop e no celular. Confira os valores em USD (formato "US$ 110,00"), a exibição de campos nulos como "Não informado", a exclusão de pendentes e transferências nos totais de consumo, e a separação entre saldo, dívida e limite. Verifique se a interface distingue demonstração local de integração ativa e se cada resposta mostra o caminho dos dados. Corrija problemas encontrados e liste somente o que continua pendente para a Etapa 2. Não solicite segredos pelo chat e não publique automaticamente.
```

---

## 3. O Que Foi Ajustado Depois da Especificação Inicial

Durante a construção e validação automatizada (29 testes unitários em [`src/lib/assistant/__tests__/assistant.test.ts`](../src/lib/assistant/__tests__/assistant.test.ts)), refinamos quatro pontos além da especificação base do guia:

1. **Rastreabilidade explícita na conversa (`"De onde vem esta resposta"`):** cada resposta do assistente ganhou um painel expansível que mostra a intenção reconhecida, os filtros aplicados, as chamadas paginadas (`POST /accounts/get` e `POST /transactions/get` com `count=25` e `offset`) e a fórmula exata usada no cálculo.
2. **Combinação livre de filtros (melhoria escolhida):** o interpretador em [`src/lib/assistant/intent.ts`](../src/lib/assistant/intent.ts) passou a cruzar simultaneamente **categoria/estabelecimento + período + conta**, aceitando meses por nome (`outubro`, `novembro`, `dezembro`), janelas relativas (`últimos 30 dias`, `mês passado`, `última semana`), intervalos brasileiros (`01/11/2026 a 30/11/2026`) e comparativos (`Gastos por categoria`, `Gastos por conta`, `Gastos por período`).
3. **Proteção contra ambiguidade no nome das contas:** perguntas contendo `"Plaid Checking"` ou `"Plaid Business Credit Card"` foram ajustadas para filtrar a conta correspondente em vez de disparar a explicação institucional sobre a Plaid.
4. **Regra explícita de moeda quando o usuário pede Reais (`BRL`):** se o usuário perguntar `"Qual é o meu saldo em reais?"`, o assistente exibe os valores originais em `US$` e acrescenta um aviso claro explicando que nenhuma conversão implícita de câmbio foi aplicada.
