# Repaginação Journal 2.0

Referência: `docs/design/Aurevo-Journal/` (mock, tokens, ilustrações). Decisão de 2026-12-15: **mantém a Newsreader** (e a IBM Plex Sans); Georgia não entra. Nada de regra de negócio, banco, fila offline ou sync muda.

| Etapa | O que | Estado |
|---|---|---|
| 0 | Base de verificação: teste de contraste dos tokens, captura "antes" | feita (2026-12-15) |
| 1 | Tokens do Journal em `globals.css` (cores, raios 8/10/11/15px, sombras, `tracking-label`), `themeColor`, `appearance.ts`, `manifest` | feita (2026-12-15) |
| 2 | Primitivas em `components/ui/` (Button, Card, Note, Label, Heading, Mark, Progress, Chip, Badge, Tabs, RuledTextarea, campos), docs em `docs/design/design-system.md`; `AreaChips`, `WorkBadge` e `PageHeader` já usam | feita (2026-12-15) |
| 3 | Casca e navegação (`nav-items.ts`, `mobile-bar.tsx`, `app-nav.tsx`, layout `(app)`) | feita (2026-12-15) |
| 4 | Modais (faixa de marca-texto no topo), aviso de desfazer, barra do cronômetro, tela offline | feita (2026-12-15) |
| 5 | Telas em ondas (5a a 5f feitas em 2026-12-15): 5a Hoje/Tarefas/Hábitos/Agenda, 5b Listas/Receitas/Mercado, 5c Dinheiro/Metas, 5d Treinos/Saúde, 5e Espaços/Casa/Foco/Assistente/Resumo, 5f Perfil/Configurações/Busca/Avisos/Lançar | a fazer |
| 6 | 46 ilustrações novas e 12 mapas musculares (`ArtKey` no core, validação do sync) | feita (2026-12-15) |
| 7 | Auth, site público, Kids, `/l/[token]`, admin, ícones PWA | feita (2026-12-15) |
| 8 | Revisão por breakpoint, acessibilidade, offline (`sw.js` SHELLS), `pnpm check` | feita (2026-12-15) |

## Etapa 0: o que ficou

- `apps/web/src/design/contrast.test.ts`: lê os tokens de `globals.css` e confere 4,5:1 (texto) e 3:1 (bordas, ícones, foco) nos dois temas, 53 casos. Todos passam hoje. Cada troca de cor das etapas seguintes passa por ele.
- `docs/design/antes/hoje-desktop-claro.jpg`: captura de referência da tela Hoje.

## Limites encontrados

- `next dev` não sobe: `next.config.ts` devolve `headers: []` para `/offline` fora de produção e o Next recusa. Para ver o app local, use `next build` e `next start` com as variáveis do Supabase vazias (modo demonstração).
- A extensão do Chrome não muda a largura da janela. Resolvido na Etapa 8 com `scripts/capturas.mjs` (playwright-core usando o Chrome instalado): capturas em 390, 768 e 1280, claro e escuro.

## Etapa 1: o que mudou

- Paleta do Journal 2.0 nos tokens existentes (papel `#f6f2e8`, folha `#fffdf7`, tinta `#20304a`, azul `#31549a`, marca-texto `#f3d66e`, tinta escura `#213453`; escuro `#151b26`/`#202a39`). Os nomes dos tokens não mudaram, então todas as telas herdam a cor sem edição.
- Forma: `--radius-md` 8px, `-lg` 10px, `-xl` 11px, `-2xl` 15px (antes 4 a 6px); sombra do cartão mais leve; novo `tracking-label` (0,14em) para os rótulos em caixa alta.
- Newsreader e IBM Plex mantidas. Teste de contraste (53 casos) passou sem ajustar nada; `pnpm check` 8/8.
- Fica para a Etapa 7: cores fixas fora do app (templates de e-mail do Supabase, `share-card.ts`, `icon.svg`, ícones PWA, `apps/android`) e as ilustrações de `art.tsx`, que têm cor própria de figurinha.
- Conferido na tela (desktop): Hoje e Tarefas, claro e escuro. Tablet e celular ainda sem captura.

## Etapa 2: o que mudou

- `components/ui/` com 11 peças e 7 testes de marcação (`ui.test.ts`). CSS novo em `globals.css`: `card-deep`, `label`, `mark`, `note` (com fita), `field-ruled`, `progress`, `chip`, `badge`. As classes antigas continuam.
- Já migrados: `AreaChips` (agora `Tabs`), `WorkBadge` (`Badge`) e `PageHeader` (`Heading`). Mesmas classes e mesmo comportamento; as demais telas migram na Etapa 5.
- Não conferido na tela: o modo demonstração não mostra os chips de área, então eles só foram validados por teste e pelo build. Os demais componentes ainda não aparecem em tela.

## Etapa 3: o que mudou

- `components/nav-items.ts`: lista única dos destinos, usada pelo menu e pelo topo do celular (antes cada um tinha a sua).
- `components/mobile-bar.tsx` (novo): no celular, o topo tem a marca, os ícones de Buscar, Configurações e Perfil, e uma faixa de atalhos que rola de lado com Treinos, Espaços, Metas, Casa e pets e Saúde. Antes só havia Treinos, Espaços, Configurações e Perfil; Metas, Casa e pets, Saúde e Buscar não tinham caminho direto no celular.
- Barra de baixo com cantos de cima arredondados e sombra; item atual do menu lateral com fundo suave além da cor marca-texto. Barra de 5 lugares, "+" no centro, tablet 96px e desktop 248px (recolhível) ficam como estavam.
- Teste (`nav-items.test.ts`) garante que todo destino é alcançável no celular e que a barra tem 5 lugares com o Criar no centro.
- Conferido na tela: desktop (menu lateral). O celular só foi conferido pelo HTML gerado (ícones, faixa e links presentes); o navegador bloqueia iframes e não muda a largura, então a conferência visual de 390px e 768px fica para o Playwright (C5).

## Etapa 4: o que mudou

- Modal: faixa de marca-texto de 5px no topo da folha (celular) e da janela (desktop). Comportamento intocado (`<dialog>`, foco, rascunho, voltar, pergunta ao descartar).
- Aviso de desfazer e cronômetro da receita: marca-texto na lateral (no cronômetro, só quando acaba).
- `/offline`: refeita com `Card`, `Label`, `Heading` (“Sem *conexão*”) e `buttonClass`. O service worker segue entregando a mesma rota.
- Esqueletos de carregamento já usam `card` e `rounded-md`, então herdaram os novos tokens sem mudança.
- Conferido na tela (desktop): modal do Criar e `/offline`. Celular não conferido (ver Etapa 3).

## Etapa 5a: Hoje, Tarefas, Hábitos e Agenda

- `.sticky-note` passou a ter a fita adesiva do `.note` (uma classe só, `-0.6deg`): o bilhete de Listas e de Treino em andamento em Hoje, e os 21 usos pelo app, herdam o visual.
- Hoje: dia da semana em `Label` (caixa alta), mês em itálico azul, "N coisas" no marca-texto; "Tarefas de hoje" e "Hábitos de hoje" com `Heading` e barra `Progress`; o contador de tarefas virou `Badge`.
- Hábitos: barra de progresso da meta numérica usa `Progress` (com `role="progressbar"` como antes); títulos "Metas" e "Rotina" com `Heading`.
- Tarefas: etiquetas viraram `Chip`. Agenda: título do mês com `Heading`.
- Não conferido na tela: o modo demonstração mostra uma Hoje estática, sem estas telas; só foram validadas por typecheck, lint, testes e build. Pedir uma conferência visual com dados reais (ou o Playwright com a conta mock).

## Etapa 5b: Listas, Receitas e Mercado

- Títulos de bloco com `Heading` (Novo link, Links ativos, Passo a passo, nome da lista, "N produtos para comprar").
- Lista aberta: barra `Progress` com os itens marcados (acréscimo visual; o texto "Faltam N itens" continua).
- "Todas as listas": os totais por lista viraram `Badge`.
- Não conferido na tela (modo demonstração não tem listas); só typecheck, lint, testes e build. `pnpm check` 8/8.

## Etapa 5c: Dinheiro e Metas

- `Heading` nos títulos de Dinheiro (`Section`, mês, "Para onde foi o dinheiro", Importar extrato) e de Metas (título da meta, Nova meta).
- Barra de andamento de cada meta usa `Progress`.
- Ficaram como estavam: as barras dentro de linhas expansíveis (cartões e metas do planejamento), por serem `span` em `summary`, onde um `div` seria HTML inválido; e o cartão "Dinheiro livre" (tinta escura), que já herda os tokens.
- Não conferido na tela (demo sem dados); `pnpm check` 8/8.

## Etapa 5d: Treinos e Saúde

- 10 arquivos: os títulos de bloco (`text-2xl`) viraram `Heading` em Treinar, Evolução, Fichas e Exercícios guardados, Programa, Treino em andamento e Saúde.
- Ficaram como estavam: títulos grandes de ficha/exercício/treino (30px e 26px, tamanho próprio), o cronômetro e a edição de treino, que já herdam tokens e modal.
- Não conferido na tela (demo sem dados); `pnpm check` 8/8.

## Etapa 5e: Espaços, Casa, Foco, Assistente e Resumo

- 9 arquivos: títulos de bloco viraram `Heading` (Espaços: Casal, Família, Pessoal, Acerto do casal, Atividade; Casa: Novo cuidado; Foco concluído; Resumo: Últimos 7 dias, Feito, Metas, Pela frente).
- Ficaram como estavam os títulos com `id` de âncora (Grupos, Desafios, Convidar, Gerenciar), os com ícone ao lado e os de várias linhas: o `Heading` ainda não aceita `id`/ícone, e trocar sem isso mudaria os links de âncora. Fica como melhoria do `Heading`.
- Assistente não tem título de bloco a migrar. Não conferido na tela; `pnpm check` 8/8.

## Etapa 5f: Perfil, Configurações, Busca, Avisos e Lançar

- 8 arquivos: títulos de bloco viraram `Heading` (Perfil: Dias ativos, Dados do cadastro; Configurações: Tema, Tamanho do texto, Animações, Seus dados, Sua chave; Busca: grupos e Lançamentos; Avisos: Neste aparelho, O que avisar).
- Ficaram: os títulos com `id` de âncora (Conexões ativas, Segurança, Ordem dos blocos, Trocar senha/e-mail, Duas etapas), os com ícone e os do convite. Pendência: `Heading` aceitar `id` e ícone.
- Lançar abre em modal e já herda a Etapa 4. Não conferido na tela; `pnpm check` 8/8. Etapa 5 completa.

## Etapa 6: ilustrações novas

- 46 ilustrações do Journal (`icones/journal`) entraram na galeria: `ARTS` no core (chaves como `green-apple`, `rice`, `bible`, compatíveis com a validação do sync, que lê `ART_KEYS`, e com o `check` de `lists.icon`), categorias das galerias de hábitos e compras, e sugestão pelo nome ("Arroz" → `rice`, "Macarrão" → `pasta`, "Sal grosso" → `salt`). Nenhuma chave antiga mudou; itens já guardados seguem iguais.
- Os desenhos estão em `components/art-journal.ts` (gerados dos SVG do mock, viewBox 100, sem script nem link externo), desenhados por `Art` sobre o fundo de papel da família. Teste garante que toda chave da galeria tem desenho e que os SVG são seguros.
- Sem migration: o banco não restringe a chave (só o formato do ícone da lista).
- **12 mapas musculares**: o mock os exportou do próprio app (`muscle-figure.tsx`), então já existem; nada a migrar. Os **9 esboços de exercício** são, pelo LEIA-ME do mock, referência visual sem validação para instrução física: não entram (a mídia do catálogo de exercícios segue como item do roadmap).
- **Atlas, Diário e Devocional**: ficam só como aparência por ora, sem telas novas (decisão recomendada, sem objeção); `devocional.svg` pode servir à tela de Fé numa etapa futura.
- Não conferido na tela (a galeria só aparece com dados); `pnpm check` 8/8, 678 testes no core.

## Etapa 7: fora do app

- Cores fixas para a paleta do Journal: `icon.svg` (fundo `#213453`, papel `#f6f2e8`, marca-texto `#f3d66e`), ícones PWA 192/512/maskable e `apple-icon.png` regerados do SVG (maskable com o desenho a 72%, na zona segura), `share-card.ts`, `twa-manifest.json` (Android) e os 6 modelos de e-mail do Supabase (gerados por `templates/gerar-emails.mjs`, que também foi atualizado).
- `Heading` ganhou `as` (tag separada do tamanho) e `id` (âncora). 80 títulos migrados: login e cadastro, site público, Kids, admin, `/verificar`, convite e os de âncora que tinham ficado nas etapas 5e/5f. Telas /l/[token] mantêm o título grande próprio.
- **Ação sua**: os e-mails só mudam no Supabase quando os `.html` de `packages/db/supabase/templates/` forem colados no painel (docs/tech/emails-do-supabase.md). O APK do Android só muda de cor ao ser regerado; `public/aurevo.apk` não foi tocado.
- Conferido na tela (desktop, modo demonstração): login e página inicial pública. Kids, admin e `/l` não foram vistos. `pnpm check` 8/8.

## Etapa 8: revisão final

- `scripts/capturas.mjs` (+ `playwright-core` como devDependency, sem baixar navegador): 5 rotas do modo demonstração (/, /entrar, /hoje, /planos, /offline) x 3 tamanhos x 2 temas, em `docs/design/depois/` (30 capturas). Nenhuma tem rolagem lateral.
- Visto pela primeira vez em celular e tablet: topo do celular com atalhos (Etapa 3), barra de baixo, menu de 96px, Hoje claro e escuro, landing e login. Tudo conforme o desenho.
- Achado e corrigido: no escuro o cartão "Dinheiro livre" (`--brand-deep` `#0f1520`) sumia no fundo `#151b26`. Agora `#1b2a45`; o teste de contraste (53 casos) segue verde.
- Offline: nenhuma rota nova; `SHELLS` do `sw.js` não muda. Acessibilidade: contraste coberto por teste; rótulos e `role=progressbar` preservados nas migrações.
- **Não visto** (sem dados no modo demonstração): telas com conteúdo real de Tarefas, Hábitos, Listas, Dinheiro, Metas, Treinos, Espaços, Kids, admin e `/l/[token]`. Para isso falta um Supabase de teste com a conta mock (C5 completo).
