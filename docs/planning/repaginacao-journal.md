# Repaginação Journal 2.0

Referência: `docs/design/Aurevo-Journal/` (mock, tokens, ilustrações). Decisão de 2026-12-15: **mantém a Newsreader** (e a IBM Plex Sans); Georgia não entra. Nada de regra de negócio, banco, fila offline ou sync muda.

| Etapa | O que | Estado |
|---|---|---|
| 0 | Base de verificação: teste de contraste dos tokens, captura "antes" | feita (2026-12-15) |
| 1 | Tokens do Journal em `globals.css`, `tokens.json`, `themeColor`, `appearance.ts` | a fazer |
| 2 | Primitivas em `components/ui/` (Button, Card, Note, Label, Field, Chip, Tabs, Progress, Mark, Heading) | a fazer |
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
