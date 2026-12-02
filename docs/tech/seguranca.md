# Segurança: o que existe, o que não existe e por quê

Estado em 02/12/2026.

## Senha, e-mail e verificação em duas etapas

- **Trocar a senha** (Configurações → Segurança) pede a senha de agora, aplica as mesmas regras do cadastro e encerra as sessões dos outros aparelhos.
- **Trocar o e-mail** envia um link ao endereço novo (modelo "troca-email"); a troca só vale depois de abri-lo. Os testes automáticos só validam o formulário: um envio real iria a um endereço de teste.
- **Verificação em duas etapas (TOTP)**: qualquer pessoa pode ligar em Segurança, com Google Authenticator, Authy, 1Password etc.

### Onde a verificação é exigida

| Onde | Como é garantido |
| --- | --- |
| Painel de administração | **No banco**: `require_admin()` só aceita sessão `aal2` (passou pelo segundo fator). Mesmo que alguém contorne a tela, as funções recusam. A tela também redireciona (liga ou pede o código). |
| Aplicativo, para quem ligou | **No aplicativo**: o login e o proxy mandam para `/verificar` enquanto a sessão for só de senha. |

**Limite que precisa ficar claro:** para o uso comum, a verificação é uma barreira do aplicativo, não do banco. Quem tem a senha e chama a API do Supabase diretamente ainda obtém uma sessão só de senha, e as tabelas do usuário seguem protegidas apenas pela RLS (que não exige `aal2`). Fechar isso exigiria acrescentar `aal2` a toda política de acesso de quem tem fator ligado. Fica como melhoria futura; para o administrador, que é o caso crítico, já está fechado.

### Primeiro acesso do administrador

A conta de administrador não tem o segundo fator ligado. No primeiro acesso, `/admin` leva a Configurações → Segurança: ligar o aplicativo de códigos, e então o painel abre. Sem isso o painel não abre (nem pelo banco).

## Limite de tentativas

| Caminho | Situação |
| --- | --- |
| Entrar com senha | O Supabase Auth limita tentativas por IP. Não há contador próprio. |
| Códigos de convite (`AUR-` + 8 caracteres) | 32⁸ ≈ 1,1 × 10¹² combinações, uso único, validade de 7 dias. Adivinhar não é viável: com 20 tentativas por segundo, a chance por dia de acertar um dos códigos abertos é desprezível. |
| Código de pareamento de criança | Mesmo formato, validade de 10 minutos, uso único; o PIN do responsável tem bloqueio após erros. |
| Códigos de 6 números do segundo fator | O Supabase limita as tentativas de verificação. |

Por isso não foi criado um contador de tentativas no banco. Reavaliar se o cadastro público trouxer abuso real (monitorar pelo painel de Falhas e pelos registros do Supabase).

## Falhas e alertas

O painel `/admin/falhas` mostra as falhas dos últimos 7 dias, agrupadas, sem nome de ninguém e sem o detalhe técnico. Falta o **alerta ativo** (e-mail ou mensagem quando uma falha novo aparece): depende de escolher o canal. Ideia: uma verificação diária que envia um e-mail ao administrador com as falhas novas.

## Segredos

- A senha do banco e a chave `sb_secret` nunca entram no repositório, na Vercel nem em arquivos do projeto. **Troque as duas** (passaram por conversa de trabalho).
- Antes de cada envio ao GitHub, uma varredura procura essas chaves, as senhas das contas de demonstração e a do administrador em todo o histórico.
- As senhas de teste ficam só em `docs/local/` (fora do Git).
