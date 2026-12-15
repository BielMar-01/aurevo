# Design System: Lab × estado atual

Referência: `Aurevo-Lab/journal.css` e `lab.css` (nunca editados). Estado atual: `apps/web/src/app/globals.css`, `apps/web/src/components/ui/` e `docs/design/design-system.md` (Journal 2.0, etapas 0 a 8, já na `main`).

## 1. O que já está igual ao Lab

| Item | Lab | App hoje |
|---|---|---|
| Papel / folha / tinta / azul | `#f6f2e8` / `#fffdf7` / `#20304a` / `#31549a` | igual (`--surface-100/200`, `--ink`, `--brand`) |
| Marca-texto, linha, ponto, nota | `#f3d66e`, `#ded9ca`, `#d3cdbe`, `#faebae` | igual |
| Escuro | `#151b26` / `#202a39` / `#f3eddf` / `#adc3ff` | igual |
| Cartão | raio 11px, sombra `0 2px 0` | igual (`--radius-xl`, `--shadow-sm`) |
| Controle | raio 8px | igual (`--radius-md`) |
| Nota com fita, `mark`, rótulo em caixa alta (1,7px) | sim | igual (`.note`, `.mark`, `.label`) |
| Papel pontilhado 19px | sim | igual |
| 146 ilustrações (100 originais + 46 Journal) | sim | igual (`ARTS`, `art.tsx`, `art-journal.ts`) |
| 33 ícones de interface | Lucide | o app já usa `lucide-react` |

## 2. O que ainda difere (escopo da repaginação)

| Tema | Lab | App hoje | Ação |
|---|---|---|---|
| Fonte dos títulos | Georgia | Newsreader (decisão anterior) | **Decisão D1** |
| Fonte do texto | Segoe UI (sistema) | IBM Plex Sans | **D1** |
| Menu lateral | 220px, azul `#1b2940`, grupos "01 Organizar / 02 Minha vida / 03 Compartilhar", botão "+ Novo registro" amarelo, "Índice", sumiço total ao recolher | 248px (recolhível), 96px em tablet, 76px recolhido; sem grupos | reescrever `app-nav.tsx`; **D2** |
| Cabeçalho | botão de menu, migalha "Meu dia / Hoje", Buscar, Avisos, Tema, perfil (inicial) | só no celular (`mobile-bar.tsx`) | novo `app-header.tsx` em todos os tamanhos |
| Barra de baixo (celular) | Hoje, Tarefas, **+**, Dinheiro, **Menu** | Hoje, Tarefas, +, Hábitos, Dinheiro | trocar o 5º lugar por Menu |
| Menu rápido | `<dialog>` lateral com o menu inteiro | faixa de atalhos | novo `QuickMenu` |
| Índice | diálogo com busca entre todas as telas | não existe | novo `IndexDialog` |
| Ponto de quebra | 1000px (container query) | `sm`/`lg` do Tailwind | alinhar em token único (R1) |
| Alvo de toque | `min-height: 44px` em botões e campos | 44px nos principais | generalizar |
| Folha de baixo (modal no celular) | `<560px`: encosta embaixo, cantos 18px | já existe (Etapa 4) | conferir |
| Aviso (toast) | `#14233c`, lateral amarela, acima da barra | `undo-toast.tsx` | conferir posição |
| Capa (`.cover`) | gradiente azul `#18283f → #29497d` | sem | usar em Início/Baixar/Planos |
| Dígito grande (`.digit`) | 52px Georgia | cronômetro próprio | conferir |
| Estados | Normal / Vazio / Erro / Carregando / Offline por tela | cada tela tem o seu | padronizar (`EmptyState`, `Skeleton`, erro, `SyncBanner`) |

## 3. Arquitetura proposta (centralizada)

- **Tokens**: um só lugar, `globals.css` (`:root` com `light-dark()`), espelhado em `docs/design/tokens.json` por teste (a ser criado) para não divergirem. Grupos: cor, tipografia, espaçamento (escala 4px), raios, sombras, bordas, movimento, ponto de quebra, tamanho do menu, safe areas.
- **Componentes**: `components/ui/` (já tem Button, Card, Note, Label, Heading, Mark, Progress, Chip, Badge, Tabs, RuledTextarea) + novos: `Sidebar`, `AppHeader`, `BottomBar`, `QuickMenu`, `IndexDialog`, `Gallery`/`Tile`, `Row` (a linha `.rule`), `Stat` (rótulo + número + barra), `Cover`, `Digit`, `PageState`.
- **Regra**: tela nunca escreve cor, raio ou fonte direto; usa token ou componente. Teste de contraste (53 casos) continua guardando as cores.
- **Temas**: claro e escuro por `data-theme` (já existe) + preferência do sistema; texto maior e movimento reduzido preservados.

## Catálogo das peças (R3)

Todas em `apps/web/src/components/ui/` e exportadas por `ui/index.ts`; usam só tokens (nada de cor ou medida solta) e têm teste em `ui.test.ts`.

| Peça | Uso | Lab |
|---|---|---|
| `Subtitle` | linha em itálico sob o título | `.sub` |
| `Row` + `RowList` | linha de lista: controle, ilustração, título, apoio, ações; quebra em 2 linhas abaixo de 560px; `done` risca | `.rule` |
| `Gallery` + `Tile` | grade de ilustrações (3 por linha no celular, `auto-fill` de 115px acima); `Tile` vira botão ou link com `as` | `.gallery`, `.tile` |
| `StatGrid` + `Stat` | 3 cartões-resumo; no celular o primeiro ocupa a linha; `tone="deep"` é o marinho; barra e ação opcionais | `.three` |
| `Cover` | capa marinha com título e palavra em destaque amarelo | `.cover` |
| `PageState` | `empty`, `error` (role alert, com ação), `offline` (bilhete) e `loading` (esqueleto); `EmptyState` e `error.tsx` já usam | Vazio/Erro/Offline/Carregando |

Já existiam e ficam: `Button`, `Card`, `Note`, `Label`, `Heading`, `Mark`, `Progress`, `Chip`, `Badge`, `Tabs`, `RuledTextarea`. O diálogo (`Modal`) já é folha de baixo abaixo de 560px com a faixa amarela no topo; o aviso (`UndoToast`) agora é marinho com filete amarelo, acima da barra de baixo e da área segura.
