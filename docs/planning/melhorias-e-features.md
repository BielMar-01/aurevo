# Melhorias e novas features

Lista viva, criada em 2026-12-15 a partir da análise do projeto. **No fim de cada sessão: abrir este arquivo, marcar o que foi feito (com a data e o commit) e propor o próximo item.**

Legenda: `[ ]` a fazer · `[~]` em andamento · `[x]` feito. Ordem de ataque sugerida: bloco A, depois B, C e D; as features (E) entram conforme a decisão do dono do produto.

## A. Banco: mais rápido
- [x] **A1. RLS com `(select auth.uid())`.** 143 usos de `auth.uid()` cru nas policies são reavaliados linha a linha. Trocar por `(select auth.uid())` em migration nova (sem editar as antigas), com os testes de RLS passando.
- [x] **A2. `is_member()` por linha.** Função `security definer` consultada a cada linha de `items` e `transactions`. Embrulhar em `select` e/ou índice `space_members (user_id, space_id) where left_at is null`.
- [x] **A3. Índices parciais de `items`.** `items (space_id, kind, created_at) where deleted_at is null` e `items (space_id, done_at desc) where kind = 'list_item' and done_at is not null` (sugestões de compra).
- [x] **A4. Payload do Hoje.** Premissa corrigida em 2026-12-15: o aparelho já recebe só até 300 nomes resumidos (`summarizeBought`), e a consulta de 1000 linhas só roda quando a versão dos dados muda (senão é 304) e agora usa `items_bought_idx`. Sem ganho em mudar o contrato. Sobra o **sync incremental**, adiado em 2026-12-15 por risco: `/api/today` monta campos derivados no servidor (compartilhamento por membro, totais e `doneToday` dos hábitos a partir de `habit_checks`, janela de 7 dias das tarefas), e um delta por `updated_at` erraria quando alguém entra ou sai do Casal, quando uma tarefa sai da janela e quando só uma marca de hábito muda (ela não mexe em `items.updated_at`). O custo real é refazer ~10 consultas (inclusive todas as marcas de hábito) a cada mudança de versão. **A4b (decidir com números):** `/api/today` agora escreve o log `today_payload` (bytes, ms, contagens) e o cabeçalho `Server-Timing`; olhar os logs da Vercel por alguns dias antes de mexer. Alternativas baratas se doer: memoizar a resposta por versão no servidor e buscar `habit_checks` só da janela necessária.
- [x] **A5. Retenção.** Limpeza agendada (pg_cron) de `activity_log`, `api_calls`, lixeira, `couple_day_marks` e `devotional_days` antigos. Já existia para avisos, erros, atividade, chamadas de API e lixeira; as marcações do casal e do devocional ficam de propósito (histórico, RN-198).
- [ ] **A6. Advisor do Supabase** (segurança e desempenho) no projeto certo `tculrutybwdnruneiklr`: o conector do Claude está em outra conta, então rodar pelo painel ou pela CLI e tratar o que aparecer.

## B. Telas e front: mais fluido
- [x] **B1. Divisão de código.** Nenhum `dynamic()` hoje. `art.tsx` (40 KB) entra em todas as telas. Carregar sob demanda: seletor de imagens, modal de Dinheiro, gráficos, importação de extrato, Modo Kids. Feito em 2026-12-15: menu "+" (com baixa em ociosidade, para continuar offline) e formulário de lançamento. JS por tela: Treinos 360→298 KB, Dinheiro 377→313, Listas 394→376, Hoje 435→426. Importação, Kids e demais já são rotas próprias (Next divide por rota). O maior ganho veio de `"sideEffects": false` no `@aurevo/core`: o pacote de 233 KB (catálogo de exercícios, zod e sync, carregado em toda tela) saiu das rotas. Total por tela, do começo ao fim: Hoje 435→398 KB, Tarefas 389→342, Treinos 360→257, Dinheiro 377→272, Listas 394→338 (sem compressão).
- [x] **B2. IndexedDB em lojas separadas.** Hoje tudo (dados, fila, treino, timers) é um registro só, regravado inteiro a cada toque. Feito em 2026-12-15: o registro único virou 6 partes (`meta`, `data`, `queue`, `workout`, `timer`, `timerConfigs`) na versão 2 do banco local, com migração automática do formato antigo. `transact` continua igual para quem chama, mas só regrava as partes que mudaram (marcar série do treino não reescreve mais as tarefas), e `peek` lê só o necessário. 10 testes com IndexedDB simulado (`fake-indexeddb`), que agora também existe no app web (`pnpm --filter @aurevo/web test`). **Não testado em navegador real nem com as contas mock** (as senhas não estão salvas); conferir em Android e iPhone com um aparelho que já tenha dados da versão antiga.
- [ ] **B3. Realtime no lugar do polling** (Casal e Família): um canal por espaço avisando só "versão mudou".
- [ ] **B4. Fichas e Exercícios offline** (treino acontece onde o sinal é ruim).
- [x] **B5. Esqueletos e `loading.tsx`** por rota; prefetch de rota no menu inferior. Feito em 2026-12-15: `loading.tsx` no grupo `(app)` (também habilita o prefetch das rotas de servidor pelo menu), componente `Skeleton`/`ScreenSkeleton` e `NoDataState` nas 9 telas offline (Hoje, Tarefas, Listas, Hábitos, Agenda, Casa, Busca e as duas de Resumo). Não verificado visualmente com sessão logada; falta o esqueleto no Treinar e no Modo Kids.
- [x] **B6. Listas longas:** virtualizar ou paginar "Feitas" e usar `content-visibility: auto` abaixo da dobra. Feito em 2026-12-15: classe `defer-row` a partir da 31ª linha nas tarefas e nos itens de lista (listas curtas não mudam). Não paginei "Feitas": a tela de tarefas já mostra só as de hoje e os itens de lista são no máximo 500. Sem medição em aparelho. Feito em 2026-12-15: classe `defer-row` a partir da 31ª linha nas tarefas e nos itens de lista (listas curtas não mudam). Não paginei "Feitas": a tela de tarefas já mostra só as de hoje e os itens de lista são no máximo 500. Sem medição em aparelho.
- [ ] **B7. Quebrar arquivos grandes:** `lists-screen.tsx` (771), `item-fields.tsx` (558), `money.ts` (560), `sync.ts` (901).

## C. Qualidade e operação
- [ ] **C1. Teste em celular real** (Android e iPhone): alarme, vibração, tela acesa, offline em segundo plano.
- [x] **C2. Alerta de falhas:** avisar quando a fila rejeitar operações em série (o que aconteceria com uma migration atrasada). Feito em 2026-12-15 (RN-201): `/api/sync` grava no registro de falhas (origem `sync`, só tipos e contagens, nunca conteúdo) e escreve um log JSON `sync_rejected` que a Vercel pode alertar; 3 ou mais recusas, ou o lote inteiro, contam como graves. Falta criar a regra de alerta na Vercel (Observability/Log Drains) e ver `sync` no painel de gestão. Feito em 2026-12-15 (RN-201): `/api/sync` grava no registro de falhas (origem `sync`, só tipos e contagens, nunca conteúdo) e escreve um log JSON `sync_rejected` que a Vercel pode alertar; 3 ou mais recusas, ou o lote inteiro, contam como graves. Falta criar a regra de alerta na Vercel (Observability/Log Drains) e ver `sync` no painel de gestão.
- [~] **C3. `db push` no deploy** (job do CI com aprovação), para o banco nunca ficar atrás do site. Workflow `db-migrate.yml` pronto (2026-12-15). Ambiente `production` criado em 2026-12-15 no GitHub, com BielMar-01 como revisor obrigatório. **Falta só o secret `DATABASE_URL`** (Settings → Environments → production → Add environment secret), com a connection string do session pooler **depois de trocar a senha do banco (C4)**: de propósito não gravei a senha que passou pelo chat. O site pode subir antes da aprovação: escrever migrações compatíveis com o site anterior. Workflow `db-migrate.yml` pronto (2026-12-15). **Falta você** criar o ambiente `production` com revisor e o secret `DATABASE_URL` (passos no README). O site pode subir antes da aprovação: escrever migrações compatíveis com o site anterior.
- [ ] **C4. Segredos:** trocar a senha do banco e a chave secreta que passaram pelo chat em 2026-12-15 e atualizar a Vercel.
- [ ] **C5. e2e `.mjs` viram Playwright no CI** (com Supabase de teste).

## D. Pendências já conhecidas (ver `decisoes-e-pendencias.md`)
- [ ] D1. Trocar e-mail e senha pela tela; foto do perfil visível ao Casal.
- [ ] D2. Importação: transferências entre contas próprias, parcelas de cartão, PDF.
- [ ] D3. "Feitas hoje" olhar dias anteriores (hoje só 7 dias no aparelho).

## E. Novas features (precisam de decisão do dono do produto)
- [ ] **Treinos:** editar treino terminado (acrescentar séries); progressão de carga sugerida; descanso entre séries; copiar treino anterior; foto/vídeo dos exercícios.
- [ ] **Dia do casal:** respostas escritas visíveis aos dois (decidir privacidade); ofensiva do casal.
- [ ] **Tarefas:** "pular esta vez" em recorrentes; rodízio de responsável.
- [ ] **Receitas:** converter lista existente em receita; ajustar porções; ingredientes para a lista de mercado; cronômetro por passo.
- [ ] **Dinheiro:** categorização aprendida das escolhas da pessoa; leitura de fatura em PDF.
- [ ] **IA / caixa de entrada:** foto de nota fiscal, áudio e WhatsApp (n8n).
- [ ] **Resumo semanal e avisos** mais inteligentes.

## Registro de sessões
| Data | Feito | Próximo |
|---|---|---|
| 2026-12-15 | Arquivo criado. A1 a A3: migration `…067` aplicada em produção (ensaio com ROLLBACK antes; 71 policies reescritas, 3 índices criados). A5 conferida (já existia). B1 e A4 fechados: menu "+" e lançamento sob demanda, e `sideEffects: false` no core (−40 a −100 KB por tela). | B2 e o sync incremental; olhar o esqueleto de B5 logado num aparelho. |
| 2026-12-15 (3) | B5: esqueletos e `loading.tsx`. | B2 e sync incremental. |
| 2026-12-15 (5) | C2 (alerta de recusas), C3 (workflow de migração, falta configurar no GitHub), B6 (`defer-row`). | Você: C4 e configurar C3. Eu: sync incremental e B3. |
| 2026-12-15 (5) | C2 (alerta de recusas), C3 (workflow de migração, falta configurar no GitHub), B6 (`defer-row`). | Você: C4 e configurar C3. Eu: sync incremental e B3. |
| 2026-12-15 (4) | B2: IndexedDB em partes, migração v1→v2, testes. | Conferir B2 num aparelho real; sync incremental (A4b); B3 (Realtime). |
