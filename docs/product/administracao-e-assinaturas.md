# Administração e assinaturas: desenho

**Estado (02/12/2026):** o desenho abaixo vale, e a **etapa 2 já está construída**: papel de administrador, tabelas de planos e assinaturas (só o plano Grátis) e o painel `/admin`, de leitura (visão geral, contas, planos), com registro das consultas. **Falta tudo o que envolve cobrança.** Provedor pretendido: Asaas, Stripe ou semelhante (comparação em `docs/planning/melhorias-e-novidades.md`, seção 3). Cobrar dinheiro exige escolhas suas (provedor de
pagamento, preços, regras de cancelamento) e cuidados legais. Este documento organiza o que
construir, em que ordem e o que precisa ser decidido antes.

## 1. Objetivo

Ter uma pessoa (ou poucas) com papel de **administrador**, que gerencia contas e assinaturas sem
nunca ler o conteúdo pessoal de ninguém: tarefas, hábitos, dinheiro, treinos e grupos continuam só de
quem os criou.

## 2. Papéis

| Papel | Quem | Pode |
| --- | --- | --- |
| Pessoa usuária | qualquer conta | usar o app, ver e mudar o próprio plano |
| Administrador | poucas contas de confiança | ver contas e planos, conceder período de teste ou cortesia, pausar, reativar, fazer reembolso registrado |
| Administrador geral | só o dono do produto | tudo acima, mais criar/remover administradores e editar planos |

Regras:
- O papel **não** nasce de um cadastro comum: só o administrador geral concede.
- Exigir **verificação em duas etapas** nas contas com papel administrativo.
- **Sem "entrar como a pessoa".** O administrador resolve pelo painel e nunca vê o que a pessoa guardou.
- Excluir ou pausar uma conta não apaga o histórico financeiro da assinatura (obrigação fiscal), só os dados pessoais, conforme a lei.

## 3. O que o administrador vê

Somente metadados: e-mail, nome, data de criação, último acesso, plano, estado da assinatura,
pagamentos (valor, data, resultado), tickets de suporte. **Nunca:** conteúdo de tarefas, hábitos,
lançamentos, treinos, grupos, fotos ou notas.

Telas do painel (`/admin`, fora das buscas e protegida):
1. **Visão geral:** contas novas, ativas, em teste, pagantes, canceladas; receita do mês.
2. **Contas:** busca por e-mail, ficha com plano e histórico de cobranças.
3. **Assinaturas:** lista por estado, com ações (conceder teste, cortesia, pausar, reativar).
4. **Planos:** nome, o que inclui, preço, ativo ou não.
5. **Registro de ações:** quem fez o quê e quando (só leitura).
6. **Administradores:** quem tem acesso (só o geral).

## 4. Planos e limites

Um plano é um conjunto de **permissões e limites**, não de telas. Candidatos a limites, a decidir:
número de grupos, tamanho do grupo, número de fichas de treino, importação de extrato, Modo Kids,
histórico (quanto tempo para trás), armazenamento de fotos.

Esboço (sem valores, para você decidir):

| Plano | Para quem | Ideia de conteúdo |
| --- | --- | --- |
| Grátis | quem está conhecendo | uso pessoal completo, com limites generosos |
| Pessoal | uso individual sem limite | todos os recursos pessoais |
| Casal / Família | quem divide a rotina | espaços compartilhados, Modo Kids |

> Decisão sua: quais recursos ficam em cada plano. **Regra de ouro proposta:** o que é de segurança
> e de posse dos dados (exportar, excluir a conta, ver o próprio histórico) nunca é recurso pago.

## 5. Estados de uma assinatura

`teste` → `ativa` → (`em atraso` → `cancelada` | `ativa`) → `encerrada`. Mais: `cortesia` (dada
por administrador) e `pausada`.

- **Em atraso:** um período de carência (ex.: 7 dias) com aviso, sem perda de dados.
- **Cancelada / encerrada:** a pessoa volta ao plano Grátis e **não perde** os dados; só ficam
  bloqueados os recursos acima do limite grátis. Nada é apagado por falta de pagamento.
- Mudança de plano: efeito imediato para cima; para baixo, no fim do período já pago.

## 6. Pagamento

O Aurevo **não guarda dados de cartão**: o provedor de pagamento cuida disso.

Provedores a comparar (verificar taxas, Pix, boleto, recorrência e notas fiscais antes de escolher;
os valores mudam): Stripe, Mercado Pago, Asaas, Pagar.me. Critérios: Pix e boleto recorrentes,
cartão, taxas, emissão de nota, reembolso, qualidade do aviso automático (webhook), documentação.

Fluxo proposto:
1. Pessoa escolhe o plano em Configurações → Assinatura.
2. Vai à página de pagamento **do provedor** e volta ao app.
3. O provedor avisa o Aurevo (webhook assinado) quando o pagamento é confirmado, falha ou é cancelado.
4. O Aurevo atualiza o estado e libera ou limita os recursos. O aviso é a única fonte da verdade.
5. Avisos por e-mail: recibo, falha de cobrança, renovação próxima, cancelamento.

## 7. Dados (esboço)

- `plans`: id, nome, ativo, limites (JSON), preço de referência.
- `subscriptions`: conta, plano, estado, início, fim do período, origem (pago, cortesia, teste), id no provedor.
- `payments`: assinatura, valor, moeda, estado, data, id no provedor (nunca dados de cartão).
- `admins`: conta, nível (admin / geral), quem concedeu, quando.
- `admin_log`: quem, ação, alvo, quando (apagar só por política de retenção).

Todas as leituras do painel passam por funções do banco que **só devolvem metadados** e conferem o
papel; nenhuma política dá ao administrador acesso às tabelas de conteúdo. As mesmas travas já
usadas em Grupos (resumo por função, tabelas fechadas) servem de modelo.

## 8. Segurança e privacidade (LGPD)

- Base legal clara por finalidade (execução de contrato para cobrar; consentimento para o resto).
- Política de privacidade e termos de uso **antes** de cobrar (revisão jurídica; hoje não existem).
- Dados de crianças (Modo Kids): contrato e cobrança só com adulto responsável.
- Retenção: dados financeiros pelo prazo fiscal; dados pessoais apagados quando a pessoa pedir.
- Registro de todo acesso administrativo; revisão periódica da lista de administradores.
- Segredos do provedor só no servidor, nunca no código ou no navegador.

## 9. Etapas sugeridas

| Etapa | O que entrega | Depende de |
| --- | --- | --- |
| 1 | Termos, privacidade, página de Planos definitiva | revisão jurídica, preços |
| 2 | Papel de administrador + painel só de leitura (contas e planos) | etapa de segurança (verificação em duas etapas) |
| 3 | Planos e limites aplicados no app, com plano Grátis para todos | decisão dos limites |
| 4 | Cobrança de verdade com um provedor, em modo de teste | escolha do provedor |
| 5 | Ações do painel (conceder teste/cortesia, pausar) + avisos por e-mail | etapas 2 e 4 |
| 6 | Notas fiscais, reembolsos e relatórios | contador |

A etapa 2 pode começar sem cobrança e já dá visibilidade ao produto.

## 10. O que preciso que você decida

1. Qual provedor de pagamento (ou quer que eu compare com os valores atuais antes)?
2. Haverá plano Grátis para sempre ou só período de teste? Quanto dura o teste?
3. O que cada plano inclui e quanto custa (ou prefiro propor opções)?
4. Quem serão os administradores além de você?
5. Tem contador e CNPJ para emitir nota? Isso define o provedor.
6. Quem revisa termos de uso e privacidade (advogado)?
7. Pagamento só mensal, ou também anual com desconto?

## 11. Riscos a observar

- Cobrar sem termos e privacidade aprovados.
- Um painel de administração que enxergue conteúdo pessoal: quebra a promessa do produto.
- Bloquear dados de quem deixou de pagar: o desenho acima evita, mantendo posse e exportação sempre gratuitas.
- Depender de um único administrador: manter pelo menos duas pessoas de confiança.

## 12. O perfil administrador de verdade (mapeado em 04/12/2026)

**Pedido:** o perfil admin deve ser um perfil de **gestão do app**, não um usuário comum com uma tela a mais:
ver usuários, planos, quem está pendente, o financeiro e afins. **Hoje não faz isso.** Estado real:

| Capacidade | Hoje | Falta |
| --- | --- | --- |
| Entrada própria | Entra pelo `/entrar` comum e cai em Hoje, com o app inteiro | Cair direto em `/admin`, menu só de gestão, sem Hoje, Tarefas etc. Conta de gestão separada da de uso |
| Visão geral | Contas, novas, ativas, grupos, falhas, contas por plano | Pagantes, em teste, pendentes, canceladas; receita do mês |
| Relatórios de uso | **Feito** (04/12): novos membros, ativas, retenção, funções e telas mais usadas | Exportar CSV; comparar períodos |
| Contas | Lista com busca (e-mail, nome, plano, estado) | **Ficha da conta**: plano, assinatura, histórico de cobranças, datas |
| Assinaturas | Só a tabela no banco, sem tela | Lista por estado (teste, ativa, **pendente de pagamento**, cancelada, pausada, cortesia) |
| Ações | Nenhuma (só leitura) | Conceder teste ou cortesia, pausar, reativar, registrar reembolso, sempre com motivo e no registro |
| Planos | Lista com contas por plano | Criar e editar plano, preço, limites e o que inclui |
| Financeiro | Nada | Receita do mês, receita recorrente (MRR), cobranças pagas, **pendentes e em atraso**, reembolsos, taxas do provedor, previsão; exportação para o contador |
| Registro de ações | Existe no banco (`admin_log`) | Tela de leitura com filtro |
| Administradores | Um (nível owner) | Tela para o geral conceder e retirar acesso |
| Suporte | Nada | Avisos do que precisa de atenção (pagamento recusado, conta com muitas falhas) |
| Segurança | 2FA exigido, só metadados, consulta registrada | Manter: **nunca** mostrar conteúdo da pessoa nem "entrar como" ela |

### Como entra no plano

- **Bloco 9: Gestão de contas e assinaturas (não depende de cobrança).** Entrada própria do admin, ficha da conta,
  lista de assinaturas por estado com os pendentes em destaque, ações com motivo (teste, cortesia, pausa,
  reativação), tela do registro de ações e de administradores, editar plano. Dá para entregar antes de ter provedor,
  porque trata os estados que já existem no banco.
- **Bloco 10: Financeiro do app.** Só depois de escolher o provedor (você disse que define depois): cobranças,
  receita, MRR, inadimplência, reembolsos, taxas e exportação para o contador. Vem de avisos do provedor
  (webhooks), nunca de dados de cartão.
- **Perfil e papéis:** `admin` vê e atende; `owner` também edita planos e administradores (já é a regra da seção 2).
