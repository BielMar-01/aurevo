# Backup e restauração do banco

**Estado:** nunca foi testado. Este documento é o roteiro para você (ou eu, com a senha) testar.

## O que conferir primeiro

1. No painel do Supabase, **Project Settings → Add-ons / Database → Backups**: qual é o seu plano? O plano gratuito **não** inclui backups automáticos; planos pagos têm backup diário (e, com o complemento "Point in Time Recovery", restauração a qualquer minuto). Se estiver no gratuito, o banco hoje **não tem rede de segurança**.
2. Quanto tempo os backups ficam guardados (varia por plano).
3. Quem pode restaurar (o dono da organização).

## Teste de restauração (faça uma vez, antes de divulgar)

1. Crie um projeto Supabase **novo e vazio** (de teste, descartável).
2. Restaure o backup mais recente do projeto de verdade nele (pelo painel, ou baixando o backup e aplicando).
3. Entre pelo app apontando para o projeto de teste (variáveis `NEXT_PUBLIC_SUPABASE_URL` e a chave pública) e confira: as contas de demonstração entram, Hoje abre, o painel de administração lista as contas.
4. Apague o projeto de teste.

Anote a data e o resultado no fim deste arquivo.

## Backup por conta própria (além do do Supabase)

Cópia lógica do banco, para guardar fora do Supabase (disco seu, nuvem sua):

- Com o Docker instalado: `pnpm dlx supabase db dump --db-url "<URL de conexão>" -f backup.sql` (e `--data-only` para só os dados).
- A URL de conexão leva a senha do banco: digite-a só no seu terminal, não em arquivos do projeto.
- Guarde o arquivo criptografado e fora da pasta do repositório. Ele contém dados pessoais de todas as contas.

Frequência sugerida: semanal enquanto houver poucas contas; diária ao começar a divulgar.

## O que um backup NÃO cobre

- Os arquivos de imagens (Storage) são copiados à parte.
- As configurações do painel do Supabase (modelos de e-mail, URLs permitidas): os modelos estão em `packages/db/supabase/templates/`; as URLs estão em `docs/tech/emails-do-supabase.md`.

## Registro de testes

| Data | Quem | Resultado |
| --- | --- | --- |
| (ainda não feito) | | |
