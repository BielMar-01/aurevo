# Aurevo

Assistente virtual de vida completo: dinheiro, tarefas, rotina, hábitos, listas, casa, pets e família. Web responsivo primeiro, depois PWA e mobile.

Slogan: **Sua vida com mais clareza.**

Produção: https://aurevo-one-pied.vercel.app (cada push na `main` publica na Vercel).

## Estrutura
- `docs/product/` visão, escopo, espaços, convites, privacidade e Modo Kids
- `docs/design/` marca, tokens, PWA, logos e o protótipo (`mock/aurevo-mock.html`, abre direto no navegador)
- `docs/planning/` decisões tomadas e perguntas em aberto
- `docs/reference/` documento mestre original (base financeira, stack e fases)

## Como ver o protótipo
Abra `docs/design/mock/aurevo-mock.html`. Use a barra superior para alternar entre você e Mariana, tema, celular/desktop e ver um convite recebido.

## Desenvolvimento
Requisitos: Node 22 ou superior e pnpm 11.

```
pnpm install
pnpm dev      # http://localhost:3000
pnpm check    # lint, tipos, testes e build
```

| Pasta | Conteúdo |
| --- | --- |
| `apps/web` | Next.js: telas, login, PWA, Hoje (com uso offline), Dinheiro e Lançar |
| `packages/core` | Regras puras: dinheiro livre, datas, hábitos, fila offline, formatação e senha |
| `packages/db` | Migrações SQL com RLS e testes em Postgres embarcado (PGlite) |

Os testes do banco simulam o schema `auth` do Supabase.

Para aplicar migrações novas num projeto real: `pnpm dlx supabase db push --db-url "$DATABASE_URL" --workdir packages/db` (porta 5432 do pooler). Não edite uma migração já aplicada; crie outra.

### Modo offline
A tela Hoje lê e grava primeiro no aparelho (IndexedDB). Cada ação entra numa fila, enviada em ordem a `POST /api/sync`; reenviar não duplica. O service worker (`apps/web/public/sw.js`) só funciona no build de produção (`pnpm build` e `pnpm --filter @aurevo/web start`). Para mudar o formato dos caches ou do registro local, troque o nome ou a versão.

### Dinheiro
Funciona só com internet. Saldos vêm das movimentações (view `account_balances`). Lançamentos não são gravados direto na tabela: passam pelas funções `add_entry`, `add_transfer`, `pay_bill`, `settle_receivable` e `delete_transaction`, que mantêm os registros ligados coerentes.

- **Contas mensais:** pagar cria a do mês seguinte; desfazer o pagamento remove a que foi criada, se ninguém mexeu nela; excluir a conta em aberto encerra a repetição. Enquanto a seguinte não existe, o dinheiro livre conta todos os vencimentos até o fim do mês. A regra de datas está em `packages/core/src/recurrence.ts` e na função `next_monthly_due`, com teste que compara as duas.
- **Posso comprar?:** calculado no aparelho, sem gravar nada.
- **Em Hoje:** o dinheiro livre e as contas atrasadas ou dos próximos 7 dias vêm de `/api/money`. Não são guardados no aparelho: sem internet, a tela mostra um aviso no lugar.

O padrão de commits está em [CONTRIBUTING.md](CONTRIBUTING.md).

## Deploy na Vercel
1. Importe o repositório e defina **Root Directory** como `apps/web`.
2. Sem variáveis de ambiente, o deploy roda em **modo demonstração** (dados de exemplo, nada é salvo).

## Ativar contas (Supabase)
1. Crie um projeto no Supabase.
2. Aplique, em ordem, os arquivos de `packages/db/supabase/migrations/`.
3. Cadastre na Vercel as variáveis de [apps/web/.env.example](apps/web/.env.example) e refaça o deploy.
4. Em **Authentication > URL Configuration**, informe o endereço do site e libere `https://SEU-DOMINIO/auth/callback`.
5. Em **Authentication > Providers > Email**, exija senha de 8 caracteres com minúscula, maiúscula, número e símbolo. A validação do app não cobre chamadas feitas direto à API.
