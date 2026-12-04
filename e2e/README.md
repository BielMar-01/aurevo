# Roteiros de navegador (e2e)

Playwright contra o aplicativo de verdade: criam contas de teste (`teste-e2e-…@example.com`), usam a tela como
uma pessoa usaria, conferem o resultado no banco e apagam tudo ao fim.

**Rode só contra um banco de teste.** Eles escrevem e apagam dados. Não aponte para o banco de produção com
pessoas reais (a limpeza só toca contas `teste-e2e-…`, mas o risco não vale).

```bash
cd e2e && npm install
pnpm --filter web build                        # o aplicativo precisa estar construído (modo local)
export PGHOST=… PGUSER=… PGPASSWORD=…          # conexão (pooler) do banco de teste
export SUPABASE_URL=https://<projeto-de-teste>.supabase.co
SUITES="saude casa" bash run.sh local          # algumas suítes, ou sem SUITES para todas
APP_URL=https://… bash run.sh remoto           # contra um deploy já publicado
```

- `E2E_CHANNEL` escolhe o navegador (`msedge` é o padrão; `chrome`, ou vazio para o Chromium do Playwright).
- `notifications` só roda com `NOTIFICATIONS_DISPATCH_SECRET` no ambiente.
- Para rodar no GitHub Actions é preciso um projeto Supabase de teste com as migrações aplicadas e três
  segredos do repositório (`E2E_PGHOST`, `E2E_PGUSER`, `E2E_PGPASSWORD`) mais `E2E_SUPABASE_URL`. Ver
  `docs/tech/suites-de-navegador.md`.
