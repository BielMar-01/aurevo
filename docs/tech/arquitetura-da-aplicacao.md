# Arquitetura da aplicação

Escopo: MVP (Hoje, Dinheiro essencial, Listas e tarefas) com o modelo já preparado para Casal, Família e Kids. Integrações externas (WhatsApp via n8n, Open Finance, pagamentos) ficam para depois, mas há um ponto de encaixe pronto: a **caixa de entrada**.

## Princípios
1. **Privacidade no banco.** Quem vê o quê é decidido por RLS no Postgres, não pela tela.
2. **IA propõe, regra calcula.** A IA devolve um rascunho validado; cálculos (dinheiro livre, divisões, pontos) são código determinístico e testado.
3. **Tudo passa pela caixa de entrada.** Web, áudio, foto e (depois) WhatsApp geram o mesmo rascunho e a mesma confirmação.
4. **Offline desde o início.** Toda mudança é uma operação com id de idempotência; o servidor aceita reenvio sem duplicar.
5. **Dinheiro em centavos inteiros.**

## Estrutura do repositório (pnpm + Turborepo)
```
apps/web            Next.js (PWA, rotas /api)
packages/core       regras puras: dinheiro livre, divisão do casal, pontos kids (100% testável)
packages/db         migrações SQL, tipos gerados, políticas RLS, seeds
packages/ai         schemas Zod dos rascunhos, prompts, interpretação
packages/ui         componentes e tokens do design system
packages/config     tsconfig, eslint, tailwind
```

## Camadas
- **Interface (React):** lê e escreve num armazenamento local (IndexedDB). Nunca espera a rede para responder.
- **Sync:** fila de operações local, enviada ao servidor com `client_op_id`; recebe mudanças por Realtime/consulta incremental (`updated_at`).
- **API (route handlers do Next.js):** validação com Zod, chamam o Supabase com o token do usuário (RLS ativo). Chave de serviço só em rotas internas.
- **Banco (Supabase):** Postgres + RLS, Auth, Storage (comprovantes), Realtime, filas e cron.
- **IA:** recebe uma entrada da caixa de entrada e devolve um rascunho estruturado. Nada é gravado como definitivo sem confirmação, salvo regra explícita do usuário.

## Caixa de entrada (ponto de encaixe do n8n)
Tabela `inbox` + endpoint `POST /api/inbox`.
- Web e PWA gravam direto (autenticados).
- Depois, o n8n chama o mesmo endpoint com um segredo assinado (HMAC) e um `idempotency_key` por mensagem, informando o usuário já vinculado ao número.
- Status: `received → interpreted → confirmed | discarded`. A confirmação cria a transação ou item e responde no canal de origem.
- Vincular número de WhatsApp ao usuário será uma tela própria (código de verificação), planejada com as integrações.

## Fluxos críticos
- **Registrar gasto:** entrada → rascunho (valor, data, categoria, conta, divisão) → confirmar/editar/descartar → `transactions` + recálculo do dinheiro livre.
- **Dinheiro livre:** função em `packages/core` recebe saldo, pendências, fatura, reservas, previstas e margem; devolve resultado e as linhas do cálculo (a tela mostra as linhas).
- **Convite:** código curto, uso único, expira; `accept_invite()` cria o vínculo e grava o que a pessoa escolheu compartilhar; nada pessoal é compartilhado por padrão.
- **Kids:** criança marca missão → `pending_approval` → responsável aprova → lançamento no razão de pontos; resgate gera crédito virtual, sem movimentar dinheiro.
- **Offline:** operações na fila; conflito de campo simples = última escrita; contadores (pontos, aportes) mesclam por operação.

## Segurança e LGPD
- RLS em todas as tabelas; chave de serviço nunca vai ao navegador.
- Perfis de criança sem e-mail, com consentimento do responsável registrado.
- Exportar e apagar os dados do usuário; sair de um espaço preserva o histórico compartilhado.
- Limite de requisições e proteção contra bots nas rotas públicas.
- Cache offline só no aparelho do dono; limpar ao sair da conta.

## Testes (prioridade)
1. `packages/core` com testes unitários (dinheiro livre, divisão, pontos).
2. Testes de RLS: cada política com um usuário que **deve** ver e um que **não deve**.
3. Fluxo ponta a ponta no Playwright: registrar gasto, convite e aceite, offline e sincronização.

## Fatias de entrega sugeridas
1. Base: monorepo, Auth, perfil, espaço pessoal, RLS e CI.
2. Hoje: itens (tarefas, hábitos) com offline.
3. Dinheiro: transações, contas, dinheiro livre explicável, quem me deve.
4. Assistente: caixa de entrada + interpretação + confirmação.
5. Casal: convite, espaço compartilhado, lista de mercado, acerto.
6. Kids e Família.

## Decisões em aberto (técnicas)
- Sync: **fila própria sobre IndexedDB** (decidido em 27/11/2026). Reavaliar PowerSync quando entrarem os espaços compartilhados.
- ORM: Drizzle ou somente cliente Supabase com tipos gerados.
- Modelo de contas e cartões: manual no MVP; importação (Open Finance) depois.
