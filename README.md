# Banco Ultra — Assistente Financeiro Conversacional com MCP, Pluggy e Plaid Sandbox

> **Aviso de transparência:** Esta aplicação é uma **demonstração educacional** de IA, MCP (*Model Context Protocol*) e APIs financeiras. **Todos os dados bancários exibidos são 100% fictícios**, baseados no formato da **Plaid Sandbox**. A Plaid é usada apenas como laboratório internacional de testes e não representa o Open Finance brasileiro (que em produção exige consentimento explícito, escopo, revogação e conformidade regulatória).

## Endereço do App Publicado

- **Web App no ar:** [https://thiagosameshima.github.io/banco-ultra-chat-mcp/](https://thiagosameshima.github.io/banco-ultra-chat-mcp/) *(publicado via GitHub Pages; a especificação OpenSpec pronta para o Lovable também está em [`specs/openspec-lovable.md`](./specs/openspec-lovable.md))*

---

## 1. Onde o Cliente Já Está, o Que o Assistente Responde e de Onde Vem Cada Dado

### Onde o cliente já está
O cenário escolhido é o **próprio aplicativo de um banco digital — o Banco Ultra**, onde o cliente já entra para conferir saldo, fatura do cartão e extrato antes de tomar uma decisão financeira. Em vez de navegar por múltiplos menus e interpretar siglas bancárias, ele conversa em português com o assistente **Ultra** na tela principal do app.

### O que o assistente responde ali
O Ultra é um assistente **somente de leitura** (não realiza Pix, pagamentos, transferências nem contratação de crédito) e responde com texto claro, cartões, tabelas e gráficos simples:

| Pergunta do cliente | O que o Ultra entrega | Origem / Endpoint (formato Plaid) |
| :--- | :--- | :--- |
| `"Mostrar minhas contas"` | Lista as 4 contas do Item, nome oficial, tipo, final (`mask`) e moeda (`USD`). | `POST /accounts/get` |
| `"Consultar meus saldos"` / `"Qual é o meu saldo?"` | Separa **dinheiro disponível** (`US$ 300,00`), **dívida nos cartões** (`US$ 5.430,00`) e **crédito disponível** (`US$ 4.980,00`), exibindo campos `null` como `"Não informado"`. | `POST /accounts/get` |
| `"Ver minhas últimas transações"` | Tabela com as 5 movimentações mais recentes, data, conta, categoria, direção (Saída/Entrada), valor e situação (Confirmada/Pendente). | `POST /transactions/get` |
| `"Resumir minhas movimentações"` / `"Explique três padrões de gasto"` | Totais de entradas, saídas e consumo confirmado + **3 padrões fundamentados nos registros** + 5 transações recentes. | `POST /accounts/get` + `POST /transactions/get` |
| `"Quanto gastei com alimentação?"` / `"Gastos por categoria em novembro"` | **[Melhoria]** Filtra e agrupa gastos por **categoria/estabelecimento**, **período** e **conta** (isolados ou combinados). | `POST /transactions/get` |
| `"Por que o saldo do cartão aparece como dívida?"` / `"Por que alguns valores são negativos?"` | Explica a semântica contábil das contas `credit` e a convenção de sinais da Plaid com exemplos reais da amostra. | `POST /accounts/get` / `POST /transactions/get` |

### O papel de cada plataforma na jornada

1. **Pluggy Docs MCP (`https://mcp.pluggy.ai/mcp`) — Documentação brasileira:** servidor MCP remoto público (Streamable HTTP, sem chave) usado na IA para aprender os conceitos de **Item** (*conexão com uma instituição*), **Conta** (*produto financeiro retornado na conexão*) e **Transação** (*movimentação ligada a uma conta*), além dos endpoints atuais como `GET /v2/transactions` com paginação por cursor (`results` e `next`).
2. **Plaid Sandbox MCP (`mcp-server-plaid`) — Laboratório de dados fictícios:** servidor MCP local (STDIO via `uvx`) que cria um **Item de teste** no Sandbox da Plaid (`get_sandbox_access_token`) sem expor dados bancários de nenhuma pessoa real. Com o acesso preparado, os endpoints `POST /accounts/get` e `POST /transactions/get` em `https://sandbox.plaid.com` retornam contas, saldos e transações inventadas em `USD`.
3. **Web App Banco Ultra (Etapa 1 — Modo demonstrativo local):** como servidores MCP locais não ficam conectados automaticamente a um site publicado e credenciais nunca devem ir para o navegador, o frontend opera de forma honesta sobre uma amostra local coerente no formato exato da Plaid ([`src/data/plaidSandboxSample.ts`](./src/data/plaidSandboxSample.ts)), isolada atrás da interface [`FinanceDataSource`](./src/services/types.ts) para futura conexão com um backend próprio (Etapa 2).

### O caminho completo de uma resposta (da pergunta até o endpoint)

```mermaid
flowchart LR
    U["Pergunta em português"] --> I["Interpretador de intenção e filtros"]
    I --> S["Camada FinanceDataSource"]
    S --> E1["POST /accounts/get"]
    S --> E2["POST /transactions/get (paginado)"]
    E1 --> C["Cálculo determinístico em código"]
    E2 --> C
    C --> R["Resposta + Tabela + Quadro 'De onde vem esta resposta'"]
```

- **Exemplo 1 — `"Qual é o meu saldo?"`:**
  1. [`parseQuery`](./src/lib/assistant/intent.ts) identifica a intenção `balances`.
  2. [`respond.ts`](./src/lib/assistant/respond.ts) consulta `getAccounts()` (`POST /accounts/get`).
  3. [`balanceSummary`](./src/lib/finance.ts) separa as contas por `type`:
     - Em contas `depository` (*Plaid Checking* e *Plaid Saving*), `balances.available` soma **US$ 300,00** de dinheiro disponível.
     - Em contas `credit` (*Plaid Credit Card* e *Plaid Business Credit Card*), **`balances.current` representa dívida** (**US$ 5.430,00** devidos ao banco, e não dinheiro guardado!). Já `balances.available` representa **limite de crédito livre** (**US$ 4.980,00** no cartão empresarial e `"Não informado"` quando a API retorna `null` no cartão pessoal). Por isso o assistente alerta para nunca somar todas as contas como patrimônio.
- **Exemplo 2 — Sinais e totais nas transações:**
  - Na API da Plaid, **`amount` positivo (`+`) é saída** de dinheiro da conta e **`amount` negativo (`-`) é entrada** (como salário `Gusto` de `-5850.00` na conta corrente ou `AUTOMATIC PAYMENT - THANK` de `-250.00` entrando na fatura do cartão).
  - O código percorre todas as páginas de `POST /transactions/get` (`count=25`, `offset` até `total_transactions`), exclui transações `pending: true` dos totais confirmados e separa transferências (`TRANSFER_OUT`, `TRANSFER_IN`) e pagamento de dívida (`LOAN_PAYMENTS`) dos gastos de consumo.
  - Toda mensagem exibe o quadro expansível **"De onde vem esta resposta"**, documentando intenção, filtros, chamadas executadas e fórmula do cálculo.

---

## 2. Como Configurar os Servidores MCP da Pluggy e da Plaid

Os arquivos de referência prontos (sem segredos) estão na pasta [`mcp/`](./mcp/):
- [`mcp/codex-config.example.toml`](./mcp/codex-config.example.toml) — modelo para `~/.codex/config.toml` (ou `%USERPROFILE%\.codex\config.toml` no Windows).
- [`mcp/mcp-servers.example.json`](./mcp/mcp-servers.example.json) — modelo JSON para clientes MCP compatíveis.
- [`mcp/roteiro-prompts-mcp.md`](./mcp/roteiro-prompts-mcp.md) — todos os prompts copiáveis (**P01 a P08**) e solução dos erros comuns.

### Passo 1 — Pluggy Docs MCP (Streamable HTTP, sem chave)
Adicione nas configurações de MCP da sua IA:
- **Nome:** `pluggy`
- **Tipo:** `Streamable HTTP`
- **URL:** `https://mcp.pluggy.ai/mcp`
- **Autenticação:** nenhuma (deixar em branco)

Reinicie o aplicativo, abra uma nova conversa, confira com `/mcp` e execute o prompt **P02** de [`mcp/roteiro-prompts-mcp.md`](./mcp/roteiro-prompts-mcp.md) para explicar o que é um *Item* com os links oficiais da documentação.

### Passo 2 — Plaid Sandbox MCP (STDIO, local via `uvx`)
1. Crie uma conta gratuita em [dashboard.plaid.com](https://dashboard.plaid.com/) e copie em **Developers > Keys** o **Client ID** e o **Secret de Sandbox**.
2. Instale o `uv` e descubra o caminho completo do `uvx`:
   - **Windows (PowerShell):**
     ```powershell
     powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"
     # Feche e reabra o PowerShell, depois rode:
     uv --version
     (Get-Command uvx).Source
     ```
   - **macOS / Linux:**
     ```bash
     curl -LsSf https://astral.sh/uv/install.sh | sh
     uv --version
     command -v uvx
     ```
3. Configure o servidor `plaid` no seu arquivo local `.codex/config.toml` (fora do repositório!), trocando o caminho do `uvx` e os placeholders pelas suas chaves de Sandbox:
   ```toml
   [mcp_servers.pluggy]
   url = "https://mcp.pluggy.ai/mcp"

   [mcp_servers.plaid]
   command = "C:/Users/SEU_USUARIO/.local/bin/uvx.exe"
   args = ["mcp-server-plaid"]
   startup_timeout_sec = 60

   [mcp_servers.plaid.env]
   PLAID_CLIENT_ID = "COLE_SEU_CLIENT_ID"
   PLAID_SECRET = "COLE_SEU_SANDBOX_SECRET"
   ```
   > **Atenção no Windows:** em arquivos `.toml`, use barras normais (`C:/Users/.../uvx.exe`) ou barras duplas (`C:\\Users\\...\\uvx.exe`), pois uma barra invertida simples dentro de aspas duplas causa erro de sintaxe TOML.
4. Reinicie a IA, confira `/mcp` e siga os prompts **P05, P06 e P07** em [`mcp/roteiro-prompts-mcp.md`](./mcp/roteiro-prompts-mcp.md) para criar o Item de teste, consultar contas/transações e gerar as tabelas com 3 padrões de gasto.

---

## 3. Especificação OpenSpec Enviada ao Lovable e Ajustes Posteriores

A especificação completa no formato **OpenSpec** (baseada nas páginas 25 a 28 do Guia Prático, já com o prompt de revisão **P09**) está em [`specs/openspec-lovable.md`](./specs/openspec-lovable.md).

### Fluxo recomendado no Lovable
1. Abra o Lovable no **modo Chat**, cole a seção **1. Prompt OpenSpec** de [`specs/openspec-lovable.md`](./specs/openspec-lovable.md) para alinhar a arquitetura da Etapa 1 sem solicitar chaves.
2. Gere a aplicação e valide com o prompt **P09 — Revisão da Prévia**.
3. Publique o web app e conecte/exporte para o seu repositório público no GitHub.

### O que foi ajustado após a especificação inicial
1. **Quadro `"De onde vem esta resposta"` em cada mensagem:** além do texto e das tabelas, adicionamos o rastreamento explícito das chamadas paginadas (`count=25`, `offset`) e da fórmula aplicada em cada resposta.
2. **Cruzamento simultâneo de filtros:** refinamos o interpretador para aceitar categoria/estabelecimento + período + conta na mesma frase.
3. **Desambiguação do nome das contas Plaid:** perguntas como `"Gastos na Plaid Checking"` filtram a conta corrente em vez de cair na resposta institucional sobre o que é a Plaid.
4. **Aviso explícito sobre conversão para Reais (`BRL`):** quando o cliente pergunta valores *"em reais"*, o assistente mantém `US$` e exibe um aviso claro de que não aplica câmbio implícito.

---

## 4. Melhoria Escolhida: Gasto por Categoria, Período e Conta

Implementamos a evolução **"Responder perguntas novas, como gasto por categoria, período ou conta"**, permitindo tanto visões agrupadas quanto filtros cruzados sobre a amostra:

- **Por categoria ou estabelecimento:** `"Quanto gastei com alimentação?"`, `"Quanto gastei com Uber?"`, `"Gastos por categoria"`.
- **Por período:** `"Gastos por período"` (visão mês a mês), `"Quanto gastei em outubro?"`, `"Quanto gastei nos últimos 30 dias?"`, `"Extrato de 01/11/2026 a 30/11/2026"`, além de aviso honesto sem inventar dados para períodos fora da amostra (ex.: `"Quanto gastei em março?"`).
- **Por conta:** `"Gastos por conta"` (comparativo entre as 4 contas), `"Quanto gastei no cartão empresarial?"`, `"Transações da conta corrente"`.
- **Combinação dos três filtros:** `"Quanto gastei com viagens no cartão empresarial em novembro?"` → retorna **US$ 1.150,00** (`United Airlines` em `19/11/2026` no `Plaid Business Credit Card`), o percentual dentro do consumo do filtro e a tabela auditável.

---

## 5. Evidências de Funcionamento

As capturas de tela da prática nos servidores MCP e da conversa no web app ficam organizadas em [`docs/evidencias/`](./docs/evidencias/README.md):
- Servidores `pluggy` e `plaid` ativos via `/mcp`;
- Tabelas de contas, transações recentes e 3 padrões de gasto consultados no Sandbox;
- Conversa no web app **Banco Ultra** com selo `"Demonstração · Dados fictícios"` e rastreabilidade dos endpoints.

---

## 6. Estrutura do Repositório e Execução Local

```text
banco-ultra-chat-mcp/
├── .github/workflows/
│   └── deploy-pages.yml          # Publicação automática opcional no GitHub Pages
├── docs/evidencias/
│   └── README.md                 # Guia para anexar os prints sem expor segredos
├── mcp/
│   ├── codex-config.example.toml # Exemplo de config TOML (Pluggy + Plaid, sem chaves)
│   ├── mcp-servers.example.json  # Exemplo de config JSON para clientes MCP
│   └── roteiro-prompts-mcp.md    # Prompts P01–P08 + erros comuns (Windows e Mac)
├── public/
│   └── favicon.svg               # Ícone monograma U do Banco Ultra
├── specs/
│   └── openspec-lovable.md       # Especificação OpenSpec + prompt P09 + ajustes
├── src/
│   ├── components/               # Blocks, Composer, Sidebar e AboutDialog
│   ├── config/brand.ts           # Marca, saudação e sugestões clicáveis
│   ├── data/plaidSandboxSample.ts# Amostra fictícia local no formato Plaid (4 contas, 33 transações)
│   ├── hooks/useConversations.ts # Histórico de conversas no navegador (sem credenciais)
│   ├── lib/
│   │   ├── assistant/            # Interpretador de intenção/filtros, respostas e 29 testes
│   │   ├── finance.ts            # Cálculos de saldos, consumo, categorias e pendentes
│   │   └── format.ts             # Formatação US$ em pt-BR e manipulação de datas ISO
│   └── services/
│       ├── types.ts              # Contratos Plaid + interface substituível FinanceDataSource
│       └── localSandboxSource.ts # Fonte local paginada (Etapa 1)
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

### Rodando no seu computador

```bash
# 1. Instalar dependências
npm install

# 2. Executar os 29 testes automatizados
npm test

# 3. Iniciar o servidor de desenvolvimento
npm run dev

# 4. Gerar build de produção
npm run build
```

---

## 7. Checklist de Conferência Antes da Submissão

- [x] O app avisa claramente que é uma demonstração e que os dados são fictícios;
- [x] Nenhuma chave (`PLAID_CLIENT_ID`, `PLAID_SECRET`, `access_token`) foi versionada no código ou nos exemplos;
- [x] Todos os arquivos e pastas citados neste `README.md` existem e possuem conteúdo;
- [x] App publicado com URL pública registrada no topo deste `README.md`;
- [x] Repositório publicado na conta do GitHub como **público**, com nome em minúsculas e sem acento (`banco-ultra-chat-mcp`);
- [ ] Opcional: adicionar os prints do seu ensaio na IA e da conversa no app em [`docs/evidencias/`](./docs/evidencias/README.md) e enviar na DIO o **link do repositório**.
