# Matriz de testes

## Larguras (todas obrigatórias em cada etapa de tela)

320, 360, 390, 412, 768, 1024, 1280, 1440 e 1920 px. Cada uma em claro e escuro. Retrato e paisagem nas de celular e tablet (390×844 ↔ 844×390; 768×1024 ↔ 1024×768). Pontos de virada a vigiar: 560px (folha de baixo), 1000px (menu lateral ↔ barra de baixo).

## Camadas

| Camada | O que cobre | Como |
|---|---|---|
| Estática | tipos, lint, build | `pnpm check` (8 tarefas) a cada etapa |
| Unidade | contraste dos tokens (53 casos), `nav-items` (alcance de todas as rotas), `ui`, `art` | Vitest |
| Banco | RLS, funções, migrations | Vitest em `packages/db` (só nas etapas com migration: R10) |
| Fluxo | formulários, modais, fila offline, permissões | `e2e/*.mjs` existentes (mais de 40) sobre as telas tocadas |
| Visual | layout em 9 larguras, sem rolagem lateral, texto sem corte | Playwright (`scripts/capturas.mjs`, a estender) |
| Comparação | app × Lab lado a lado na mesma largura e tema | Playwright (R0): abre `Aurevo-Lab` em `127.0.0.1:43180` e a tela do app |
| Acessibilidade | foco visível, ordem de tab, rótulos, nomes de botões, contraste | `axe-core` + roteiro manual com teclado |
| PWA / offline | instalar, abrir sem rede, voltar a ter rede, fila | e2e `offline.mjs` + roteiro manual |
| Android | TWA abre o site, barra de status, safe areas, teclado virtual, voltar | aparelho/emulador (precisa de você ou do emulador) |

## Matriz por tela e perfil

Perfis mock: **Ana** (dona; Casal e Família), **Bruno** (Casal), **Carla** (Família), **Lia** (criança, Kids), **Administração**. Para cada tela do inventário:

| Verificação | Ana | Bruno | Carla | Lia | Admin |
|---|---|---|---|---|---|
| Abre sem erro e sem rolagem lateral (9 larguras) | ✔ | ✔ | ✔ | ✔ | ✔ |
| Estado vazio, carregando, erro e offline | ✔ | | | | |
| Permissão (o que cada um não vê) | | ✔ | ✔ | ✔ | ✔ |
| Modais e formulários (abrir, validar, salvar, cancelar, teclado virtual) | ✔ | | | | |
| Claro e escuro | ✔ | | | | |
| Teclado e foco | ✔ | | | | |

O progresso por tela e por largura é marcado em `04-plano-e-checklist.md` ao fim de cada etapa.
