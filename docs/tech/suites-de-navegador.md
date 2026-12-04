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
