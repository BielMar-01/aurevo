# Melhorias e novas features

Lista viva, criada em 2026-12-15 a partir da análise do projeto. **No fim de cada sessão: abrir este arquivo, marcar o que foi feito (com a data e o commit) e propor o próximo item.**

Legenda: `[ ]` a fazer · `[~]` em andamento · `[x]` feito. Ordem de ataque sugerida: bloco A, depois B, C e D; as features (E) entram conforme a decisão do dono do produto.

## A. Banco: mais rápido
- [x] **A1. RLS com `(select auth.uid())`.** 143 usos de `auth.uid()` cru nas policies são reavaliados linha a linha. Trocar por `(select auth.uid())` em migration nova (sem editar as antigas), com os testes de RLS passando.
- [x] **A2. `is_member()` por linha.** Função `security definer` consultada a cada linha de `items` e `transactions`. Embrulhar em `select` e/ou índice `space_members (user_id, space_id) where left_at is null`.
- [x] **A3. Índices parciais de `items`.** `items (space_id, kind, created_at) where deleted_at is null` e `items (space_id, done_at desc) where kind = 'list_item' and done_at is not null` (sugestões de compra).
- [ ] **A4. Payload do Hoje.** Calcular as sugestões de compra no servidor (consulta agrupada) em vez de mandar 1000 linhas; depois, sync incremental por `updated_at`.
- [x] **A5. Retenção.** Limpeza agendada (pg_cron) de `activity_log`, `api_calls`, lixeira, `couple_day_marks` e `devotional_days` antigos. Já existia para avisos, erros, atividade, chamadas de API e lixeira; as marcações do casal e do devocional ficam de propósito (histórico, RN-198).
- [ ] **A6. Advisor do Supabase** (segurança e desempenho) no projeto certo `tculrutybwdnruneiklr`: o conector do Claude está em outra conta, então rodar pelo painel ou pela CLI e tratar o que aparecer.

## B. Telas e front: mais fluido
- [~] **B1. Divisão de código.** Nenhum `dynamic()` hoje. `art.tsx` (40 KB) entra em todas as telas. Carregar sob demanda: seletor de imagens, modal de Dinheiro, gráficos, importação de extrato, Modo Kids. Feito em 2026-12-15: menu "+" (com baixa em ociosidade, para continuar offline) e formulário de lançamento. JS por tela: Treinos 360→298 KB, Dinheiro 377→313, Listas 394→376, Hoje 435→426. Falta: gráficos, importação de extrato, Modo Kids e as ilustrações em Hoje.
- [ ] **B2. IndexedDB em lojas separadas.** Hoje tudo (dados, fila, treino, timers) é um registro só, regravado inteiro a cada toque. Separar `tasks`, `queue`, `workout`.
- [ ] **B3. Realtime no lugar do polling** (Casal e Família): um canal por espaço avisando só "versão mudou".
- [ ] **B4. Fichas e Exercícios offline** (treino acontece onde o sinal é ruim).
- [ ] **B5. Esqueletos e `loading.tsx`** por rota; prefetch de rota no menu inferior.
- [ ] **B6. Listas longas:** virtualizar ou paginar "Feitas" e usar `content-visibility: auto` abaixo da dobra.
- [ ] **B7. Quebrar arquivos grandes:** `lists-screen.tsx` (771), `item-fields.tsx` (558), `money.ts` (560), `sync.ts` (901).

## C. Qualidade e operação
- [ ] **C1. Teste em celular real** (Android e iPhone): alarme, vibração, tela acesa, offline em segundo plano.
- [ ] **C2. Alerta de falhas:** avisar quando a fila rejeitar operações em série (o que aconteceria com uma migration atrasada).
- [ ] **C3. `db push` no deploy** (job do CI com aprovação), para o banco nunca ficar atrás do site.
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
| 2026-12-15 | Arquivo criado. A1 a A3: migration `…067` aplicada em produção (ensaio com ROLLBACK antes; 71 policies reescritas, 3 índices criados). A5 conferida (já existia). B1 em parte: menu "+" e lançamento sob demanda. | A4 (sugestões de compra no servidor), resto de B1, B2. |
