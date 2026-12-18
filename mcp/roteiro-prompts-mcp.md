# Roteiro Prático dos Servidores MCP (Pluggy + Plaid Sandbox)

Este guia reproduz as **Práticas 1 e 2** da aula do Expert Bruno Lima, adaptando os caminhos e atalhos do Mac para **Windows (PowerShell)** — além de manter os equivalentes em macOS/Linux.

> **Regra de segurança:** nunca cole `PLAID_CLIENT_ID`, `PLAID_SECRET` ou `access_token` em prompts visíveis, prints ou arquivos versionados no Git.

---

## Parte 1 — Conectar o MCP da Pluggy (Documentação)

A Pluggy oferece um servidor MCP remoto público, sem necessidade de chave, para consultar a documentação e referência dos endpoints do contexto brasileiro.

1. Nas configurações de MCP da sua IA (Codex ou cliente compatível), adicione um servidor:
   - **Nome:** `pluggy`
   - **Tipo:** `Streamable HTTP` (HTTP com streaming)
   - **URL:** `https://mcp.pluggy.ai/mcp`
   - **Autenticação / cabeçalhos:** deixar vazios
2. Salve, feche completamente o aplicativo (`Alt + F4` ou menu **Sair** no Windows; `Command + Q` no Mac), abra novamente e inicie uma **nova conversa**.
3. Digite `/mcp` para confirmar que o servidor `pluggy` carregou as ferramentas.

### P01 | Testar a conexão Pluggy

```text
Teste o MCP pluggy usando apenas a documentação. Liste os endpoints do grupo Transaction e informe método, caminho e finalidade. Se as ferramentas não estiverem disponíveis nesta conversa, diga isso claramente. Não consulte contas e não execute operações de escrita.
```

> **Dica:** na documentação da Pluggy o grupo aparece no singular (`Transaction`), retornando 4 operações: `GET /v2/transactions` (atual, por cursor), `GET /transactions/{id}`, `PATCH /transactions/{id}` e `GET /transactions` (antigo, marcado como *deprecated*).

### P02 | Conceitos com fontes (Item, conta e transação)

```text
Use o MCP da Pluggy para explicar, como se eu não fosse técnico:

1. O que é a Pluggy?
2. O que é um Item?
3. Qual é a diferença entre Item, conta e transação?
4. Dê um exemplo simples mostrando como essas três coisas se relacionam.

Consulte a documentação e mostre os links das fontes usadas.
```

**Âncora para conferir a resposta:** *o Item conecta; a conta organiza; a transação registra a movimentação.* Um único Item pode retornar várias contas (por exemplo, conta corrente e cartão de crédito no mesmo banco).

### P03 | Endpoints de transações e paginação por cursor

```text
Use o MCP da Pluggy para consultar a documentação e explicar:

1. Quais endpoints de transações estão disponíveis e para que serve cada um?
2. Qual é o endpoint atual para listar transações?
3. Quais informações preciso fornecer para consultar as transações de uma conta?
4. O que significa paginação por cursor? Explique com um exemplo simples.

Destaque os endpoints marcados como descontinuados e mostre os links das fontes. Consulte apenas a documentação.
```

### P04 | Aprofundamento opcional (`GET /v2/transactions`)

```text
Use o MCP da Pluggy para detalhar GET /v2/transactions. Mostre método, caminho, autenticação, parâmetro obrigatório e filtros opcionais. Explique como usar results e next para percorrer todas as páginas. Inclua um exemplo com identificadores fictícios e links das fontes. Não execute a chamada de dados.
```

---

## Parte 2 — Preparar e Conectar o MCP da Plaid Sandbox (Dados Fictícios)

A Plaid Sandbox funciona apenas como **laboratório bancário com dados fictícios** (não representa o Open Finance brasileiro, que em produção exige consentimento, escopo, revogação e regras regulatórias próprias).

### 1. Obter as chaves de Sandbox na Plaid

1. Acesse [https://dashboard.plaid.com/](https://dashboard.plaid.com/) e entre na sua conta gratuita.
2. Abra **Developers > Keys** (ou o cartão **Getting started > Sandbox**).
3. Copie o **Client ID** e o **Secret** de **Sandbox** (não é necessário conectar banco pessoal nem ativar produção).

### 2. Instalar o `uv` e descobrir o caminho do `uvx`

**No Windows (PowerShell):**

```powershell
# 1. Conferir se já está instalado
uv --version

# 2. Se não estiver instalado, instalar com o script oficial da Astral (ou via winget)
powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"
# Alternativa com winget: winget install --id=astral-sh.uv -e

# 3. Fechar e reabrir o PowerShell, depois conferir versão e caminho completo do uvx
uv --version
(Get-Command uvx).Source
```

Exemplo de caminho retornado no Windows:
`C:\Users\SEU_USUARIO\.local\bin\uvx.exe`

**No macOS / Linux:**

```bash
curl -LsSf https://astral.sh/uv/install.sh | sh
uv --version
command -v uvx
```

### 3. Cadastrar o servidor `plaid` (STDIO)

Veja o modelo completo em [`mcp/codex-config.example.toml`](./codex-config.example.toml) (ou [`mcp/mcp-servers.example.json`](./mcp-servers.example.json)):

- **Nome:** `plaid`
- **Tipo:** `STDIO`
- **Comando:** caminho completo retornado para o `uvx` (ex.: `C:/Users/SEU_USUARIO/.local/bin/uvx.exe`)
- **Argumentos:** `mcp-server-plaid`
- **Variáveis de ambiente:**
  - `PLAID_CLIENT_ID` = seu Client ID da Plaid
  - `PLAID_SECRET` = seu Secret de Sandbox da Plaid

Salve, reinicie o aplicativo e confira `/mcp` em uma nova conversa.

### P05 | Testar o servidor Plaid (apenas documentação)

```text
Verifique se o MCP plaid está disponível nesta conversa. Faça uma consulta à documentação explicando o que é um Item de Sandbox e para que servem /accounts/get e /transactions/get. Não crie uma conexão ainda e não mostre credenciais. Informe se a chamada de documentação funcionou.
```

### P06 | Criar o Item de teste no Sandbox (sem webhook)

```text
Use o MCP plaid para criar um Item de Sandbox com o produto transactions.

Escolhas para esta demonstração: usar os dados prontos da Plaid, sem dados personalizados e sem webhook.

Se a ferramenta permitir escolher a instituição, use First Platypus Bank, ins_109508. Se não permitir, use o padrão da ferramenta e informe que a instituição ainda precisa ser confirmada. Não afirme que foi selecionado um banco sem verificar.

Não exiba Client ID, secret nem access_token na resposta. Informe apenas se a criação funcionou e se o token foi obtido. Mantenha o acesso disponível para a próxima consulta nesta conversa.
```

### P07 | Consultar contas, saldos, transações e três padrões de gasto

> No Windows, ajuste o caminho do `config.toml` no prompt abaixo para `%USERPROFILE%\.codex\config.toml` (ou `C:\Users\SEU_USUARIO\.codex\config.toml`).

```text
Continue usando o Item e o access_token obtidos anteriormente. Faça consultas reais à API de testes da Plaid, exclusivamente em https://sandbox.plaid.com. Pode criar e executar um pequeno programa local para isso.

Leia programaticamente somente PLAID_CLIENT_ID e PLAID_SECRET da seção mcp_servers.plaid.env do arquivo .codex/config.toml do meu usuário. Não imprima o arquivo, as credenciais nem o token. Não coloque segredos em comandos visíveis, no código ou na resposta. Se o token anterior não estiver disponível, informe antes de criar outro Item.

Consulte /accounts/get e /transactions/get. Para as transações, use os últimos 90 dias incluindo hoje e percorra as páginas necessárias, usando count, offset e total_transactions. Informe as datas efetivamente consultadas.

Se ocorrer PRODUCT_NOT_READY, espere brevemente e tente novamente, com limite de três tentativas. Em falhas de rede, informe o bloqueio e solicite somente o acesso necessário. Não invente dados.

Mostre todas as contas em uma tabela com nome, tipo, saldo atual, disponível e moeda. Mostre as cinco transações mais recentes com data, descrição, valor, conta e situação. Depois apresente uma tabela por categoria e até três padrões de gasto fundamentados no conjunto consultado.

Preserve a moeda original. Separe dinheiro disponível, dívidas e limites. Mostre campos ausentes como “Não informado”. Separe pendentes dos totais confirmados e explique os sinais dos valores (na Plaid, positivo é saída e negativo é entrada). Destaque que os dados são fictícios. Informe a quantidade de registros e os endpoints usados, sem revelar segredos.
```

---

## Solução dos Erros Mais Comuns (Página 23 do Guia · Adaptada para Windows)

| Sintoma | Como resolver |
| :--- | :--- |
| `'uv' is not recognized` / `command not found: uv` | Instale o `uv`, feche todas as janelas do terminal/IA, abra de novo e rode `uv --version`. |
| `uvx` não encontrado pelo Codex / cliente MCP | Use o caminho absoluto retornado por `(Get-Command uvx).Source` no Windows (com `.exe` no final e barras `/` ou `\\`). |
| Servidor aparece habilitado em `/mcp`, mas sem ferramentas | Salve a configuração, feche totalmente o app (confira na bandeja do Windows se não ficou em segundo plano), reabra e inicie uma conversa nova. |
| Nenhum endpoint retornado ao filtrar `Transactions` na Pluggy | Filtre pelo grupo no singular: `Transaction`. |
| Erro de sintaxe no `config.toml` | No Windows, uma barra invertida simples `\` dentro de aspas duplas em TOML é caractere de escape (`\U` dá erro!). Use barras normais `C:/Users/.../uvx.exe` ou aspas simples `'C:\Users\...\uvx.exe'`. Confira também se não há duas seções `[mcp_servers.plaid]`. |
| Erro de autenticação na Plaid (`INVALID_API_KEYS`) | Confira se copiou o Secret da seção **Sandbox** (e não Production/Limited Production) e se não ficaram espaços ou aspas extras. |
| `PRODUCT_NOT_READY` ao consultar `/transactions/get` | O Sandbox ainda está gerando o histórico inicial do Item. Aguarde alguns segundos e repita (até 3 tentativas), sem inventar dados. |
| Falha de rede / bloqueio de domínio | Permita acesso de saída HTTPS apenas para `https://sandbox.plaid.com`. |

### P08 | Diagnóstico sem expor segredos

```text
A etapa falhou. Identifique qual teste funcionou e onde parou. Mostre apenas a mensagem de erro sanitizada. Confira configuração e documentação sem exibir credenciais. Corrija o que for possível dentro desta demonstração de Sandbox e retome a etapa que falhou, sem recriar Items desnecessariamente.
```
