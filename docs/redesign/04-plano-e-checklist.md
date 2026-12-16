# Plano de implementação e checklist

Branch de trabalho: `redesign/aurevo-lab` (criada a partir da `main`). **Sem push e sem deploy** até você pedir. Um commit por etapa, nesta branch. `Aurevo-Lab/` fica intacta.

Ponto de partida: a `main` já traz o Journal 2.0 (etapas 0 a 8 de `docs/planning/repaginacao-journal.md`): paleta, `components/ui`, `Heading` em quase todas as telas, 46 ilustrações, marca e e-mails. Esta repaginação reaproveita isso e muda o que o Lab muda de verdade: **casca, navegação, composição das telas, estados e telas novas**.

Regras de cada etapa: regras de negócio, APIs, auth, permissões, banco, fila offline e sync não mudam; dados reais nunca viram mock; nenhum fluxo some ou encurta; ao fim rodam `pnpm check`, e2e relevantes (`e2e/*.mjs`) e a matriz de largura (`05-matriz-de-testes.md`); captura antes/depois; atualização deste checklist.

## Etapas

| Etapa | Escopo | Telas (ver inventário) | Depende de |
|---|---|---|---|
| **R0** Base de verificação | Capturas do Lab nas 9 larguras como gabarito; script Playwright `app × Lab` lado a lado; dados para ver telas (**D5**); `axe-core` para acessibilidade | nenhuma | decisões D1 a D6 |
| **R1** Tokens e Design System | Tokens únicos (espaçamento, movimento, ponto de quebra 1000px, menu, safe areas), teste que ata `globals.css` a `tokens.json`, fonte (D1), alvo de toque 44px | nenhuma | R0 |
| **R2** Casca e navegação | `Sidebar` (grupos, "Novo registro", Índice), recolher persistente, `AppHeader`, barra de baixo (Menu), `QuickMenu`, `IndexDialog` com as 78 rotas, busca e criar rápido, safe areas, teclado virtual, foco | todas | R1 |
| **R3** Primitivas, modais e estados | `Row`, `Gallery`, `Stat`, `Cover`, `Subtitle`, `PageState`; diálogo/folha de baixo; aviso | todas | R2 |
| **R4** Meu dia 1 | Hoje (título grande, 3 cartões-resumo, Prioridades, Agenda por dia), Tarefas, Rotinas, Agenda, Assinar calendário, Importar agenda | 1 a 6 | R3 |
| **R5** Meu dia 2 | Listas, Compartilhar lista, Hábitos, Metas, Foco, Resumo, Revisão semanal | 7 a 13 | R3 |
| **R6** Finanças | Dinheiro, Cartões, Lançamentos, Planejamento, Fechamento, Importar extrato | 14 a 19 | R3 |
| **R7** Treino e saúde | Treinos (diário ilustrado), Programa, Biblioteca, Ficha, Treinar, Evolução, Guardados; Saúde; Casa e pets; esboços de exercício | 20 a 26, 27, 28 | R3 |
| **R8** Pessoas e ferramentas | Espaços, Casal, Atividade, Grupo, Responsáveis, Convite, Kids, Parear, Lista recebida, Perfil, Falhas, Assistente, Avisos, Buscar, Lançar, Sem conexão | 29 a 41 | R3 |
| **R9** Preferências, acesso, público e admin | 12 de Configurações, 6 de Acesso, 7 públicas, 9 de Administração | 42 a 78 | R3 |
| **R10** Telas novas | Diário, Devocional (+`devocional.svg`), Atlas. Cada uma pede regras (RN), tabela e migration com RLS e testes, e confirmação sua antes de aplicar | 79 a 81 | D3 |
| **R11** Revisão final | 9 larguras, retrato e paisagem, claro/escuro, teclado, leitor de tela, PWA offline, TWA Android, documentação final | todas | todas |

## Checklist de progresso

- [x] R0 Base de verificação: gabarito do Lab e `scripts/comparar-lab.mjs` (9 larguras x 2 temas); ambiente com dados (D5) **dispensado por você em 2026-12-15**: as telas com dados serão conferidas em produção só com sua liberação ou no fim (R11)
- [x] R1 Tokens e Design System: fontes Georgia + Segoe UI (sem download), `--breakpoint-nav` 1000px, `--breakpoint-sheet` 560px, `--size-touch` 44px, movimento, áreas seguras; `design/tokens.test.ts`; `pnpm check` 8/8. O `docs/design/tokens.json` é da paleta antiga e não serve de gabarito; o teste lê o `globals.css`
- [x] R2 Casca e navegação: menu lateral com grupos (≥1000px, recolhe para 76px e lembra), "Novo registro", Índice com busca (`menu-dialog.tsx`, 6 capítulos, teste de alcance das telas), cabeçalho com caminho, Buscar, Avisos, Tema e Perfil, barra de baixo com Menu; `scripts/verificar-casca.mjs` e matriz de larguras sem problemas; e2e adaptados (não rodados: pedem banco de teste)
- [x] R3 Primitivas, modais e estados: Subtitle, Row, Gallery/Tile, Stat/StatGrid, Cover e PageState (catálogo em `02-design-system.md`), aviso no estilo do Lab, teste; conferidas numa página provisória (320, 390, 1440, claro e escuro, sem rolagem lateral); as telas passam a usá-las a partir da R4
- [~] R4 Meu dia 1: Hoje com os 3 cartões-resumo (Dinheiro livre com "Ver o cálculo" em diálogo, Tarefas e Hábitos x/y com barra), título fluido, abas do Lab (Tarefas, Rotinas, Agenda, Listas, Foco, Resumo, Revisão semanal) em Tarefas, Rotinas, Agenda, Importar, Listas, Foco, Resumo e Revisão. Feito em 2026-12-16: faixa dos próximos 7 dias em Hoje (`AgendaStrip`) e card "Momento de pausa". Falta: linhas com ilustração (Row) nas listas de tarefas e hábitos (risco para a fila offline; só com banco de teste), conferência com dados reais (ver 06)
- [~] R5 Meu dia 2: abas do Lab no alto (Meu dia em Hábitos, Metas, Foco, Resumo e Revisão; Listas e Compartilhar lista em Listas) antes do título, título "Minhas listas" com destaque, `PageHeader` com destaque e subtítulo; matriz de 9 larguras sem problemas. Feito em 2026-12-16: galeria de capas em Listas (`Gallery`/`Tile`) e Resumo com `StatGrid`. Falta: linhas de produto com Row; os cartões de Metas ficam como estão (decisão em 06), conferência com dados reais
- [~] R6 Finanças: abas do Lab em chips antes do título (Dinheiro, Cartões, Lançamentos, Planejamento, Fechamento, Importar extrato), subtítulo em cada tela, abas também no modo demonstração; matriz de 9 larguras x 2 temas sem problemas. Falta: conferência com dados reais (cartões, faturas, lançamentos) e Row com ilustração nas listas de contas
- [~] R7 Treino e saúde: abas de Treinos em chips antes do título (Treinar, Fichas, Programa, Exercícios, Evolução), subtítulos em Treinos, Saúde e Casa e pets; matriz de 9 larguras x 2 temas sem problemas. Falta: conferência com dados reais; os 20 esboços de músculo do Lab não foram trazidos porque o app já tem `muscle-figure` próprio (a comparar na R11)
- [~] R8 Pessoas e ferramentas: abas de Espaços (Espaços, Atividade, Casal, Responsáveis) antes do título e subtítulos em Espaços, Atividade, Casal, Kids, Perfil, Falhas, Assistente, Avisos, Buscar e Convite; matriz de 9 larguras x 2 temas sem problemas. Falta: conferência com dados reais; telas públicas (Kids, Parear, Lista recebida) ficam para a R9. Os e2e que buscam o link "Espaços" ou "Casal" podem achar dois (menu e aba) e pedem ajuste
- [~] R9 Preferências, acesso, público, admin: subtítulos em Configurações e Expediente; abas da Administração em chips; público e acesso mantidos (já têm texto de abertura); matriz de 9 larguras x 2 temas sem problemas em Configurações, Aparência, Conta, Expediente, Entrar, Cadastrar, Esqueci a senha, landing, Planos, Baixar, Perguntas, O que faz e Para quem é. Decisão: Configurações segue como lista com uma página por ajuste (o Lab usa abas, mas 12 abas ficam apertadas no celular). Falta: Administração só conferida no código (pede conta de administrador)
- [~] R10 Telas novas: **Diário** (`/diario`, um texto por dia, dias anteriores), **Devocional** (`/devocional`: desenho do Lab, versículo e ofensiva do Hoje, reflexão do dia) e **Atlas** (`/atlas`: busca, grupos, favoritos neste aparelho, baixar SVG), no menu e no Índice. RN-216, migração 73 `journal_entries` com RLS e 14 testes, operação `saveJournal` na fila offline (idempotente), teste do núcleo; `pnpm check` 8/8 e matriz de 9 larguras sem problemas. **A migração 73 NÃO foi aplicada em produção**: depende da sua confirmação. Diário e Devocional abrem sem internet (RN-221, 2026-12-16). Feito em 2026-12-16: os 3 passos Leitura/Reflexão/Oração (só neste aparelho; a Reflexão vale sozinha com texto escrito) e o card Momento de pausa em Hoje. Falta: testar com dados reais
- [~] R11 Revisão final: matriz completa em modo demonstração (todas as rotas estáticas do Lab mais as públicas e de acesso, 9 larguras x claro/escuro, rolagem lateral e erros de página) **sem problemas**; `pnpm check` 8/8. **Não feito, por depender de banco, conta ou aparelho:** e2e (`e2e/*.mjs`, pedem banco de teste), conferência com dados reais, axe-core, retrato/paisagem em aparelho, leitor de tela, PWA offline e TWA Android

## Riscos

- **Reescrever a navegação** mexe em todas as telas: por isso R2 vem antes e é validada em todas as larguras antes de R4.
- **Tirar itens do menu** (Buscar, Casa e pets, Perfil, Assistente, Resumo, Foco não estão no menu do Lab) não pode esconder funções: o Índice e o cabeçalho cobrem todas as 78 rotas, com teste automático de alcance.
- **Telas novas** exigem banco: não entram sem sua aprovação (R10).
- **Offline**: `sw.js` guarda as telas por rota; mudança de casca exige reconferir o cache.
- **Uma branch longa** diverge da `main`: rebase frequente.
