# Repaginação Journal 2.0

Referência: `docs/design/Aurevo-Journal/` (mock, tokens, ilustrações). Decisão de 2026-12-15: **mantém a Newsreader** (e a IBM Plex Sans); Georgia não entra. Nada de regra de negócio, banco, fila offline ou sync muda.

| Etapa | O que | Estado |
|---|---|---|
| 0 | Base de verificação: teste de contraste dos tokens, captura "antes" | feita (2026-12-15) |
| 1 | Tokens do Journal em `globals.css` (cores, raios 8/10/11/15px, sombras, `tracking-label`), `themeColor`, `appearance.ts`, `manifest` | feita (2026-12-15) |
| 2 | Primitivas em `components/ui/` (Button, Card, Note, Label, Heading, Mark, Progress, Chip, Badge, Tabs, RuledTextarea, campos), docs em `docs/design/design-system.md`; `AreaChips`, `WorkBadge` e `PageHeader` já usam | feita (2026-12-15) |
| 3 | Casca e navegação (`app-nav`, layout `(app)`) | a fazer |
| 4 | Modais, folhas, toasts, estado offline | a fazer |
| 5 | Telas em ondas: 5a Hoje/Tarefas/Hábitos/Agenda, 5b Listas, 5c Dinheiro/Metas, 5d Treinos/Saúde, 5e Espaços/Casa/Foco/Assistente/Resumo, 5f Perfil/Configurações/Busca/Avisos/Lançar | a fazer |
| 6 | 46 ilustrações novas e 12 mapas musculares (`ArtKey` no core, validação do sync) | a fazer |
| 7 | Auth, site público, Kids, `/l/[token]`, admin, ícones PWA | a fazer |
| 8 | Revisão por breakpoint, acessibilidade, offline (`sw.js` SHELLS), `pnpm check` | a fazer |

## Etapa 0: o que ficou

- `apps/web/src/design/contrast.test.ts`: lê os tokens de `globals.css` e confere 4,5:1 (texto) e 3:1 (bordas, ícones, foco) nos dois temas, 53 casos. Todos passam hoje. Cada troca de cor das etapas seguintes passa por ele.
- `docs/design/antes/hoje-desktop-claro.jpg`: captura de referência da tela Hoje.

## Limites encontrados

- `next dev` não sobe: `next.config.ts` devolve `headers: []` para `/offline` fora de produção e o Next recusa. Para ver o app local, use `next build` e `next start` com as variáveis do Supabase vazias (modo demonstração).
- A extensão do Chrome não muda a largura da janela de captura, então não gera as capturas de tablet e celular. Para o "antes/depois" por tamanho, o caminho é o Playwright (item C5 do roadmap), com viewports 390, 768 e 1280.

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
