# Suítes de navegador (e2e)

Ficam em `e2e/` (Playwright). São 50 roteiros que cobrem as telas principais ponta a ponta. Rodam contra um
banco real, por isso **só contra um banco de teste**; ver `e2e/README.md` para o passo a passo.

## Por que ainda não rodam no CI

O CI de hoje (`.github/workflows/ci.yml`) roda tipos, testes de regras (core) e testes de banco (PGlite), que não
precisam de segredo. As suítes de navegador precisam de um banco com as migrações aplicadas. Rodá-las contra a
produção não é aceitável (mistura contas de teste com pessoas reais). O caminho certo:

1. Criar um projeto Supabase só para testes (plano gratuito basta) e aplicar as migrações de
   `packages/db/supabase/migrations`.
2. Guardar no GitHub (Settings → Secrets) `E2E_PGHOST`, `E2E_PGUSER`, `E2E_PGPASSWORD` e `E2E_SUPABASE_URL`, e
   as variáveis públicas do aplicativo apontando para esse projeto.
3. Acrescentar um job que construa o aplicativo, instale `e2e/` e rode `bash e2e/run.sh local` (Chromium do
   Playwright: `E2E_CHANNEL=` vazio e `npx playwright-core install chromium`).

Novos segredos e um projeto extra são decisão da pessoa responsável; por isso o job não foi criado ainda.

## Roteiros de treino a adaptar (04/12/2026)

As animações dos exercícios deram lugar ao desenho do corpo, e o treino de séries virou um carrossel (um exercício
por tela, com os outros inertes até virarem a tela atual). Os roteiros `treinar`, `treinos` e `treinar-evolucao`
ainda procuram a "animação" e agem sobre todos os exercícios na mesma tela; precisam ser adaptados (procurar a
figura "Músculos trabalhados: …" e trocar de exercício pelo botão "Próximo exercício" antes de marcar as séries).

## Atualização de 04/12/2026 (depois do carrossel e do Dinheiro em abas)

- Os roteiros `treinar`, `treinos` e `treinar-evolucao` já procuram o desenho do corpo ("Músculos trabalhados: …")
  em vez da animação. O carrossel de treinar **não** usa `inert`: os exercícios fora da tela continuam alcançáveis, e o
  Playwright rola até eles sozinho. **Esses ajustes não foram executados** (os roteiros precisam da chave secreta do
  Supabase para criar contas de teste).
- No celular (390 px) o Dinheiro mostra uma parte por vez (abas Saldo, Contas, A pagar e Lançamentos). Os roteiros do
  Dinheiro (`money`, `money-complete`, `money-gaps`, `cartoes`, `importar`, `orcamento`, `couple*`, `modais`, `criar`)
  que procuram "Contas a pagar", "Últimos lançamentos" ou "Contas e cartões" nessa largura precisam clicar na aba
  certa antes (`page.getByRole("tab", { name: "A pagar" }).click()`), ou rodar com a janela larga (1280 px), onde
  aparece tudo.
