# Auditoria de segurança e de entradas (03/12/2026)

Validação das rotas de API, das integrações e das entradas (principalmente cadastro e login), mais o
que o navegador recebe (chaves, cookies, cabeçalhos). Feita contra a **produção**, com contas de teste
criadas e apagadas pela própria interface (`teste-auditoria-…@example.com`).

## O que foi testado

| Área | Como | Resultado |
| --- | --- | --- |
| 15 rotas `/api` e `auth/callback` | Chamadas sem sessão, com Origin de outro site, com corpo quebrado, gigante e com tipos trocados | Todas negam sem sessão (401/403); as que gravam exigem a mesma origem; nenhuma resposta vaza detalhe interno |
| Acesso entre contas | Duas contas; a segunda tenta editar, concluir, excluir, compartilhar, marcar hábito, trocar imagem, renomear e excluir lista e pôr foto em itens da primeira | 10 de 10 recusadas; a primeira não vê alteração, a segunda não vê nada dela; exportação só traz dados próprios |
| Banco por fora do aplicativo | Chave pública, sem sessão: leitura, escrita, alteração e exclusão nas 45 tabelas; funções liberadas a anônimo | 45 de 45 negadas; as 4 funções anônimas recusam segredo e aparelho inválidos |
| Banco com sessão comum | Funções de administração e de envio de avisos, tabelas fechadas, virar administrador, listar outras pessoas | Todas negadas; a conta só enxerga o que é dela |
| Cadastro | 16 entradas inválidas (nome vazio, só espaços, 81 e 5000 letras; senhas fracas, sem número, sem maiúscula, de 73 e 5000 caracteres; e-mails sem arroba, com espaço, de 300 letras, vazio, com aspas e SQL; senhas diferentes) | Todas recusadas no servidor, sem criar conta |
| Login | Senha errada, e-mail inexistente, maiúsculas, espaços, 5000 caracteres, SQL, byte nulo, campos vazios | Mesma mensagem para senha errada e e-mail inexistente; nada entra indevidamente |
| Conteúdo hostil (XSS) | HTML e script no nome, em títulos de tarefa e hábito e em nome de lista; 6 telas | Sempre texto, nada executa |
| Arquivo de calendário (.ics) | Título com quebra de linha tentando injetar evento | Escapado |
| Chaves no navegador | Busca de `sb_secret`, `service_role`, `postgres://`, chaves privadas e segredos nos arquivos que o navegador baixa | Nenhuma; o aplicativo nem usa o Supabase no navegador, só o servidor |
| Telas estreitas | Nome, título, etiqueta, etapa e lista de 200 letras seguidas, em 15 telas a 360 px | Nenhuma estoura (exceto a lista de contas do Admin, corrigida) |

## O que foi encontrado e corrigido

| # | Achado | Gravidade | Correção |
| --- | --- | --- | --- |
| 1 | Os cookies da sessão eram legíveis por script e sem `Secure`. Uma falha de XSS futura levaria a sessão embora. | Média | Agora `HttpOnly` e `Secure`, só o servidor lê (o navegador nunca fala com o Supabase) |
| 2 | Sem política de conteúdo (CSP): nada impedia carregar script de fora, embutir a página em outra ou mandar formulário para outro site | Média | CSP na versão publicada (`default-src 'self'`, sem frames, sem objetos, formulários só para si). Atualizado em 03/12: os scripts agora só rodam com um número de uso único (nonce) gerado a cada pedido pelo `proxy.ts`, sem `unsafe-inline` nos scripts (só nos estilos) |
| 3 | Senha com mais de 72 bytes dava só "Não consegui criar a conta" (limite do bcrypt do Supabase) | Baixa | Limite de 72 explicado no formulário, no cadastro, na redefinição e na troca de senha |
| 4 | Cadastro e login não conferiam o e-mail nem o tamanho antes de chamar o serviço de contas | Baixa | `isPlausibleEmail` e tetos de 254 e 256 caracteres; mesma mensagem de sempre no login |
| 5 | Relatórios de falha podiam guardar um token (JWT, `sb_…`, hash) escrito numa mensagem de erro | Baixa | O texto é limpo de chaves e tokens antes de gravar |
| 6 | `/api/notifications/dispatch` respondia quais variáveis de ambiente faltavam, para qualquer um | Baixa | Resposta genérica |
| 7 | Lista de contas do Admin estourava a tela a 360 px com um nome de 80 letras seguidas | Baixa | Quebra de linha e coluna com largura mínima zero |

## Limites de tamanho no banco (aplicado em 03/12/2026)

`20261203000038_input_limits.sql`, com teste em `packages/db/tests/input-limits.test.ts`. A API do banco aceita
escrita direta de quem tem conta, e algumas colunas não tinham limite: por fora do aplicativo dava para
gravar `profiles.display_name` com 5000 letras ou vazio, `items.title` com 5000 letras, `items.data` com
300 KB, `receivables.debtor_name` e `reason` com 5000 letras e `money_settings.muted_alerts` com 5000
itens. Em espaço compartilhado, isso deixaria a tela de quem divide lenta ou quebrada. Todas as outras
colunas testadas (contas, listas, fichas, exercícios, lançamentos, notas) já recusavam. Agora: nome do
perfil de 1 a 80 letras, título do item de 1 a 200, corpo do item até 20 mil caracteres, cobrança de
terceiros com nome até 80 e motivo até 200, e no máximo 50 alertas silenciados.

## Recomendações que dependem de você (painel do Supabase)

1. **CAPTCHA no cadastro** (Authentication → Attack Protection). Sem confirmação de e-mail, o cadastro é
   aberto e dá para criar contas em série. É a proteção mais importante agora.
2. **Tamanho mínimo da senha no Supabase = 8** e exigir letra e número (Authentication → Sign In /
   Providers → Email). Hoje o serviço aceita 6; quem chama a API de contas direto contorna as regras do
   formulário (só para a própria conta, mas vale alinhar).
3. Conferir os **limites de tentativas** do Authentication (Rate Limits) e deixar os padrões.
4. Seguem pendentes as trocas da senha do banco e da chave `sb_secret` (passaram pelo chat).

## Limites conhecidos

- **Cadastro duplicado:** com a confirmação de e-mail desligada, o Supabase responde de um jeito
  diferente para e-mail novo e já cadastrado (o app mostra a mesma mensagem de erro, mas a conta nova
  entra direto). Quem quiser descobrir se um e-mail tem conta consegue pela diferença, a custo de criar
  uma conta. O CAPTCHA (item 1) é o que encarece isso.
- **CSP:** os scripts exigem nonce por pedido (03/12/2026). Os estilos em linha seguem permitidos (o React os usa); injetar CSS é bem menos grave que script. A tela `/offline` fica fora do proxy e mantém a política fixa com `unsafe-inline`.
- **Duas etapas** para pessoas comuns continuam sendo uma trava do aplicativo, não do banco
  (`docs/tech/seguranca.md`).
- Não foi possível consultar os "advisors" de segurança do Supabase (a conta conectada não tem
  permissão); as mesmas verificações foram feitas pela API pública.

## Links secretos (03/12/2026)

Lista por link e assinatura de calendário (`20261203000043_share_links.sql`, RN-165). Desenho: endereço com 256
bits aleatórios (`crypto.randomBytes`), banco com só o hash SHA-256, funções `security definer` que o público
(anônimo) chama sem tocar em nenhuma tabela, validade (lista: até 31 dias, no banco), revogação imediata,
teto de links ativos por pessoa, `Referrer-Policy: no-referrer` e `noindex` nas rotas. Testado: o anônimo
não lê nem escreve nas tabelas, o link só alcança a lista dele, item privado de outra pessoa não aparece, link
vencido, desligado ou inventado dá a mesma resposta. Risco que sobra: quem tem o link tem o acesso (é como uma
senha compartilhada); por isso vale curto e se desliga na hora.
