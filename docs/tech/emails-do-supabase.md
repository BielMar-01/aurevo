# E-mails do Supabase Auth

Os e-mails de conta (confirmar cadastro, redefinir senha, etc.) saem do Supabase. Os modelos da
Aurevo ficam em `packages/db/supabase/templates/`: texto em português, o mesmo visual do app
(papel, azul-marinho, marca-texto amarelo), modo escuro e botão que funciona em qualquer programa
de e-mail.

## Como colar no painel

Painel do Supabase → **Authentication** → **Emails** (ou **Email Templates**). Para cada e-mail
da tabela, abra a aba, cole o **assunto** e o **conteúdo** (o arquivo `.html` inteiro) e salve.

| Aba no Supabase       | Arquivo                      | Assunto                                   |
| --------------------- | ---------------------------- | ----------------------------------------- |
| Confirm signup        | `confirmacao-cadastro.html`  | Confirme seu e-mail na Aurevo             |
| Invite user           | `convite.html`               | Você foi convidado para a Aurevo          |
| Magic Link            | `link-magico.html`           | Seu acesso à Aurevo                       |
| Change Email Address  | `troca-email.html`           | Confirme o novo e-mail da sua conta Aurevo |
| Reset Password        | `redefinir-senha.html`       | Crie uma senha nova na Aurevo             |
| Reauthentication      | `reautenticacao.html`        | Seu código de confirmação da Aurevo       |

## Duas configurações que precisam estar certas

1. **Authentication → URL Configuration → Redirect URLs**: inclua `https://aurevo-one-pied.vercel.app/**`
   (e `http://localhost:3000/**` para testar). **Site URL**: `https://aurevo-one-pied.vercel.app`.
2. Os modelos apontam para `/confirmar?token_hash=…&type=…`. Essa página só gasta o código quando a
   pessoa toca no botão; assim programas de e-mail que abrem os links sozinhos para checar vírus não
   inutilizam o link.

## Por que não há o nome da pessoa

O nome é digitado por quem se cadastra. Qualquer um poderia usar o e-mail de outra pessoa para fazer o
Supabase enviar um texto escolhido por ele. Os modelos usam só `{{ .Email }}`, `{{ .NewEmail }}`,
`{{ .Token }}` e `{{ .TokenHash }}`.

## Remetente

Sem SMTP próprio, o Supabase envia de um endereço genérico e com limite baixo de e-mails por hora.
Para o remetente aparecer como "Aurevo" e subir o limite, configure um SMTP próprio em
**Authentication → Emails → SMTP Settings** (opcional, exige um domínio e um provedor de e-mail).

## Alterando

Edite `gerar-emails.mjs` e rode `node packages/db/supabase/templates/gerar-emails.mjs`. O teste
`email-templates.test.ts` falha se os `.html` ficarem desatualizados.
