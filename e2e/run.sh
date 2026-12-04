#!/usr/bin/env bash
# Roda os roteiros de navegador. Uso: SUITES="saude casa" bash e2e/run.sh local|remoto
#   local : sobe o aplicativo já construído (pnpm --filter web build) numa porta de teste.
#   remoto: usa APP_URL (por exemplo, um deploy de pré-visualização).
# Variáveis: PGHOST, PGUSER, PGPASSWORD (banco de TESTE), SUPABASE_URL (money), E2E_CHANNEL (msedge, chrome
# ou vazio para o Chromium do Playwright). As contas criadas são apagadas ao fim (padrão teste-e2e-…@example.com).
cd "$(dirname "$0")" || exit 1
MODE="${1:-local}"
: "${PGHOST:?defina PGHOST}" "${PGUSER:?defina PGUSER}" "${PGPASSWORD:?defina PGPASSWORD}"
DEFAULT="a11y deslizar csp links desafios programa metas casa saude calendario rotinas etiquetas resumo-dia medidas orcamento pausa lembretes seguranca admin publico periodos grupos animacoes marca importar agenda descobrir treinar-evolucao treinar-tempo treinar treinos criar configuracoes cartoes modais base habits habits-year tasks-shopping couple-use family-complete kids couple-complete couple tasks lists offline money money-complete money-gaps"
[ -n "$NOTIFICATIONS_DISPATCH_SECRET" ] && DEFAULT="notifications $DEFAULT"
mkdir -p logs
if [ "$MODE" = "remoto" ]; then
  : "${APP_URL:?defina APP_URL}"
else
  (cd ../apps/web && exec env -u PGPASSWORD node node_modules/next/dist/bin/next start -p 3128) > logs/servidor.log 2>&1 &
  SERVER=$!
fi
FAIL=0
for suite in ${SUITES:-$DEFAULT}; do
  node "$suite.mjs" > "logs/$suite.log" 2>&1
  code=$?
  [ $code -ne 0 ] && FAIL=1
  echo "$suite: exit=$code ok=$(grep -c '^ok:' "logs/$suite.log")"
  [ $code -ne 0 ] && grep -v '│\|┌\|└\|├' "logs/$suite.log" | tail -8
done
[ -n "$SERVER" ] && kill "$SERVER" 2>/dev/null
node limpar-teste.mjs > logs/limpeza.log 2>&1
echo "FALHAS=$FAIL"
exit $FAIL
