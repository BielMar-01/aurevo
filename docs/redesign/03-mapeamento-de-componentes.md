# Mapeamento de componentes: Lab → app

O Lab é HTML/JS solto (`app.js`, `lab.js`). Nada dele é copiado: cada peça é refeita nos componentes reais (Next.js 16, React, Tailwind v4, `components/ui`).

## Shell e navegação

| Lab | Função | App hoje | Ação |
|---|---|---|---|
| `#side` | menu lateral com grupos, "Novo registro", Índice, Laboratório | `components/app-nav.tsx` + `nav-items.ts` | reescrever; `NAV_ITEMS` ganha `group` |
| `#indexBtn` | recolhe o menu (desktop) / abre o menu rápido (≤1000px); estado em `localStorage` | só o recolher | persistir (chave nova, ex.: `aurevo-menu`); sincronizar com `--menu-width` |
| `header` | migalha, Buscar, Avisos, Tema, perfil | `mobile-bar.tsx` (só celular), `search-box.tsx` | novo `app-header.tsx` |
| `#bottom` | 5 lugares, "+" central, Menu | barra do `app-nav.tsx` | trocar Hábitos por Menu; Hábitos vai ao menu |
| `#quick` | menu rápido em `<dialog>` | não existe | novo, com foco preso, Esc, retorno de foco |
| `mapa()` | Índice com busca entre as telas | não existe | novo; alimentado por um registro único de rotas (as 78) |
| `create()` | "Novo registro": 8 tipos | `create-menu.tsx`, `entry-modal.tsx`, `/lancar` | manter o fluxo real; só o visual |
| Busca | ícone no cabeçalho | `/busca`, `search-box.tsx` | só visual |

## Primitivas

| Lab | App hoje | Ação |
|---|---|---|
| `.card`, `.navy`, `.hero` | `Card` (`paper`/`deep`) | variante `hero` |
| `.note` | `Note` | igual |
| `.label`, `mark`, `.sub`, `h1 em` | `Label`, `Mark`, `Heading accent` | `Subtitle` (itálico) novo |
| `button.on`, `.row` de abas | `Tabs`, `Chip` | igual |
| `.rule` (linha com caixa, ilustração, texto, hora) | cada lista tem a sua | `Row` único |
| `.gallery`, `.tile` | `art-picker.tsx`, listas | `Gallery` único |
| `.bar`, `progress` | `Progress` | igual |
| `.three` (3 cartões-resumo) | sem | `StatGrid` + `Stat` |
| `.cover` | sem | `Cover` |
| `dialog`, `#toast` | `modal.tsx`, `undo-toast.tsx` | ajustar |
| Estados Vazio/Erro/Carregando/Offline | `skeleton.tsx`, `page-header` (`EmptyState`), `error.tsx`, `SyncBanner` | `PageState` único |
| `.seal` (marca) | `logo.tsx` | conferir contra o Lab |

## Mídia

| Lab | App hoje | Ação |
|---|---|---|
| `icones/originais` (100) + `journal` (46) | `ARTS` (146) | já feito |
| `icones/interface` (33 Lucide) | `lucide-react` | nada |
| `treinos/*.svg` 12 mapas | `muscle-figure.tsx` | nada (já existe) |
| `treinos/*0/1/2.svg` 9 esboços de exercício | não existe | entram no guia do exercício (R7), marcados como ilustrativos |
| `devocional.svg` | não existe | entra com a tela Devocional (R10) |
| `pwa/` 3 ícones | `public/icons` | já regerados na Etapa 7 |

## Plataformas

| Item | Observação |
|---|---|
| Aplicativo Android | `apps/android` é TWA que abre o site publicado: segue o web. Revisar cor de barra, splash e safe areas. A pasta `Aurevo-Lab/android` é um WebView de teste do protótipo e **não** será usada nem tocada. |
| PWA | `sw.js` (SHELLS), `manifest.ts`, `/offline` preservados; rotas novas entram no SHELLS só se forem offline. |
