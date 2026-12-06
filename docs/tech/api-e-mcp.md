# API e servidor MCP da Aurevo

Para a pessoa ligar a ferramenta de IA dela (Claude Code, Cursor, Claude Desktop e outras) ou um programa próprio à conta
dela. Tudo gira em torno de um **token pessoal**, criado em **Configurações → Conexões com IA**.

## O token

- Formato `aur_` + 43 caracteres aleatórios (256 bits). Aparece **uma única vez**, na criação; o banco guarda só o hash
  SHA-256 (`api_tokens.token_hash`), então nem a equipe consegue ler.
- Alcances: **Só ler**, **Ler e escrever** (escrever inclui ler) e, à parte, **Ver o dinheiro** (só leitura, sempre).
- Vale por 30 dias, 90 dias, 1 ano ou sem prazo. Até 10 ativos por pessoa. A pessoa revoga quando quiser, e a IA perde
  o acesso na hora.
- Limite de **120 chamadas por minuto por token** (`api_calls`); passou disso, 429.

## Como o acesso funciona (por dentro)

O servidor **não tem sessão** nem chave de serviço. Cada ferramenta é uma função do banco (`ai_*`, migração 55 a 58)
chamada com a chave pública e o hash do token. A função `ai_auth` confere o token, o alcance e o limite, e passa a tratar a
pessoa dona do token como quem agiu (`auth.uid()`), só dentro daquela chamada. Cada função só alcança o que é da pessoa:
o espaço pessoal e os compartilhados de que ela participa. **Nada de outra pessoa é alcançável.**

O que as ferramentas **não** fazem, de propósito: criar ou mudar dinheiro; concluir tarefa que se repete; marcar hábito
com meta de quantidade; apagar de vez (excluir vai para a lixeira de 30 dias); mexer em quem vê um item.

## Ferramentas (12)

| Ferramenta | Alcance | O que faz |
| --- | --- | --- |
| `aurevo_today` | ler | Tarefas de hoje e atrasadas, feitas hoje, hábitos do dia |
| `aurevo_list_tasks` | ler | Tarefas e subtarefas, por estado e área |
| `aurevo_list_habits` | ler | Hábitos, se marcou hoje e os últimos 7 dias |
| `aurevo_list_shopping` | ler | Itens de mercado, casa ou desejos |
| `aurevo_create_task` | escrever | Cria tarefa (data, horário, área, subtarefa) |
| `aurevo_complete_task` | escrever | Conclui ou reabre |
| `aurevo_reschedule_task` | escrever | Muda a data |
| `aurevo_delete_task` | escrever | Exclui para a lixeira (30 dias) |
| `aurevo_check_habit` | escrever | Marca ou desmarca um dia |
| `aurevo_add_list_item` | escrever | Põe um item numa lista |
| `aurevo_check_list_item` | escrever | Marca ou desmarca um item |
| `aurevo_money_summary` | dinheiro | Saldos, contas dos próximos 14 dias e 15 últimos lançamentos |

A lista fica em `apps/web/src/lib/server/ai-api.ts` (`TOOLS`): MCP e API usam a mesma, então uma ferramenta nova entra nos
dois de uma vez, junto com uma função `ai_*` no banco.

## MCP (`POST /api/mcp`)

Streamable HTTP, sem estado: cada pedido é independente, resposta em JSON, sem fluxo de eventos (`GET` responde 405).
Métodos: `initialize`, `ping`, `tools/list` (só as ferramentas que o token alcança), `tools/call` e notificações (202).
Cabeçalho `Authorization: Bearer aur_…`. Pedidos de navegador de outro site (cabeçalho `Origin` diferente) são recusados.
Erros de token e alcance viram HTTP 401/403/429; erros de uso viram resultado `isError` que a IA consegue ler e corrigir.
As instruções do servidor avisam a IA de que o texto das tarefas é **dado, não instrução**.

```bash
claude mcp add --transport http aurevo https://aurevo-one-pied.vercel.app/api/mcp \
  --header "Authorization: Bearer aur_SEU_TOKEN"
```

Ainda **não** há conexão por login (OAuth), que é o que o site do Claude e o ChatGPT exigem para conectores: está nos planos.

## API HTTP (`/api/v1`)

- `GET /api/v1` índice; `GET /api/v1/openapi.json` contrato OpenAPI 3.1.
- `POST /api/v1/tools/{ferramenta}` com os campos em JSON.
- Atalhos de leitura: `GET /api/v1/today`, `/tasks`, `/habits`, `/shopping`, `/money` (campos na query).
- Resposta `{ "data": … }` ou `{ "error": { "code", "message" } }`. Sempre `Cache-Control: no-store`; sem CORS.

## Segurança: o que observar

- Quem tem o token age como a pessoa, dentro do alcance. O texto das tarefas vai para a IA: orientar a pessoa a usar só
  ferramentas de IA em que confia (já dito na tela).
- Prompt injection: conteúdo de terceiros (um item de lista compartilhada) pode tentar instruir a IA. As ferramentas de
  escrita são limitadas, reversíveis (lixeira) e o dinheiro é só leitura; mesmo assim, pedir confirmação à pessoa antes
  de mudar muita coisa está nas instruções do servidor.
- Rotação: tokens de 90 dias por padrão; revogar é imediato. O administrador não vê tokens nem o que as IAs fizeram.

## Próximos passos possíveis

OAuth (para conectores do Claude e do ChatGPT), uso por ferramenta no painel do administrador (só contagens), webhooks,
escopos por área (só Trabalho) e ferramentas de metas e treinos.
