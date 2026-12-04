# Melhorias e novidades: o que eu faria

Escrito em 02/12/2026, depois de construir Treinos, Grupos, Períodos do dia, a área pública e a base
da administração. É uma lista de **sugestões para você escolher**, não um compromisso.

**Como ler:** prioridade **P1** (faça antes de divulgar), **P2** (próximo trimestre), **P3** (quando
houver tempo ou demanda). Esforço: **p**equeno (horas), **m**édio (dias), **g**rande (semanas).

---

## Andamento dos P1 (02/12/2026)

| Item | Estado |
| --- | --- |
| Tamanho do texto | **Feito** (Configurações → Aparência) |
| Convite por WhatsApp | **Feito** |
| Capturas de tela reais na área pública | **Feito** (conta de demonstração) |
| Perguntas frequentes | **Feito** (`/perguntas`). **Contato** ainda não: falta um e-mail ou canal de suporte real. |
| Trocar e-mail e senha dentro do app | **Feito** (Configurações → Segurança) |
| Verificação em duas etapas | **Feito**: exigida no painel (no banco) e opcional para todos |
| Falhas do app no painel do admin | **Feito** (`/admin/falhas`). **Alerta ativo** (e-mail) falta: depende do canal. |
| Lembrete por hábito | **Feito** |
| Limite de tentativas | **Analisado, não construído**: veja `docs/tech/seguranca.md` |
| Backups e teste de restauração | **Roteiro escrito** (`docs/tech/backup-e-restauracao.md`); falta você conferir o plano e rodar o teste |
| Lançamentos recorrentes automáticos | **Não feito: precisa de decisão sua.** Contas e receitas já se repetem ao pagar; lançar sozinho na data muda o sentido (o Aurevo hoje não mexe no dinheiro sem confirmação). |
| Auditoria de acessibilidade | Parcial (tamanho do texto); falta teste com leitor de tela |
| CI com as suítes de navegador | Não feito: exige guardar a senha do banco como segredo no GitHub (repositório público) |
| Termos e privacidade, revisão do Kids e do catálogo de treino, teste no celular, e-mails do Supabase, trocar chaves | **Com você ou terceiros** |

## Andamento dos P2, lote B (03/12/2026)

Regras em `docs/product/regras-de-negocio.md` (RN-150 a RN-153).

| Item | Estado |
| --- | --- |
| Subtarefas | **Feito** como "Etapas" da tarefa (não combinam com repetição) |
| Etiquetas simples | **Feito** (filtro em Tarefas e na busca) |
| Rotinas de manhã e de noite | **Feito**, como "Montar uma rotina" que cria tarefas repetidas; a rotina não fica guardada como conjunto |
| Calendário externo | **Feito**: baixar e importar .ics. Falta a **assinatura por link** (atualiza sozinha), que exige um endereço secreto por pessoa |
| Períodos do dia na Agenda e na Busca | **Feito** |
| Lista de compras por link, sem conta | **Não feito**: abre dados sem login; quero desenhar a segurança com você (endereço secreto, validade, quem edita) |

## Andamento dos P2 (03/12/2026)

Lote A (hábitos, dinheiro e corpo). As regras estão em `docs/product/regras-de-negocio.md` (RN-140 a RN-143).

| Item | Estado |
| --- | --- |
| Pausa sem perder a sequência | **Feito** (formulário do hábito: "Pausar o hábito"). Falta a pausa valer na sequência vista em Grupos. |
| Orçamento por categoria no Hoje | **Feito** (cartão "Orçamento do mês") |
| Medidas e peso com gráfico | **Feito** (Treinos → Evolução) |
| Resumo de fim de dia | **Feito**, opcional (Avisos → "Resumo do fim do dia") |
| Atalhos por hábito (deslizar para concluir) | **Não feito**: o gesto de deslizar precisa de teste num celular de verdade (conflita com a rolagem) e hoje só testo em computador. |
| Demais P2 | Pendentes: subtarefas e etiquetas, lista por link, calendário externo, rotinas, programas de treino, mesada automática, desafios e avisos de grupo, aviso por e-mail, entrar com Google ou link, páginas por situação, ações do admin, suporte, métricas de uso e os itens "novidades" (captura rápida, assistente, saúde, metas de vida) |

## 0. Antes de divulgar de verdade (P1)

| O quê | Por quê | Esforço |
| --- | --- | --- |
| Termos de uso e Política de privacidade, revisados por advogado | Obrigatório pela LGPD; o Modo Kids trata dados de crianças. Bloqueia cobrança. | g (externo) |
| Testar num celular de verdade: avisos, vibração, gesto de voltar, uso sem internet, instalar na tela inicial | Tudo foi testado em navegador de computador. Celular costuma revelar o que ele não mostra. | p |
| Colar os 6 e-mails no painel do Supabase e testar cadastro e "esqueci minha senha" com e-mail real | Hoje o app usa os e-mails padrão em inglês. | p |
| Trocar a senha do banco e a chave `sb_secret` | Passaram pelo chat. | p |
| Verificação em duas etapas para administradores | O painel mostra e-mails de todas as contas. | m |
| Backups automáticos e um teste de restauração | Hoje depende do que o plano do Supabase oferece. Nunca foi testado. | p |
| Alerta quando o aplicativo falha (hoje só há um registro interno de erros) | Descobrir problema antes do usuário. | p |
| Limite de tentativas (login, convite, código de criança) | Evita adivinhação e abuso, principalmente com cadastro público. | m |
| Rodar as suítes de navegador no CI | Hoje rodo à mão, e já houve falhas intermitentes. O CI só roda lint, tipos, testes e build. | m |
| Revisão profissional do catálogo de exercícios e das animações | 55 dos 71 exercícios ainda sem animação; ilustrações não foram revisadas por quem entende de treino. | g (externo) |

## 1. Melhorias do que já existe

### Hoje
- **Atalhos por hábito do dia:** deslizar para concluir, adiar com um toque (já existe em tarefas; faltam hábitos). P2, p.
- **Resumo de fim de dia:** "hoje você fez X; amanhã tem Y". Pode vir como aviso à noite. P2, m.
- **Modo foco:** esconder tudo menos a próxima tarefa por 25 minutos. P3, p.

### Tarefas, listas e Agenda
- **Subtarefas** e **etiquetas** simples (casa, trabalho, saúde). P2, m.
- **Lista de compras por link, sem conta:** quem não tem o Aurevo abre e marca. Ótimo para casais e famílias e traz gente nova. P2, m.
- **Calendário externo:** importar e exportar `.ics` (Google, Apple). P2, m.
- **Rotinas de manhã e de noite:** conjuntos de tarefas que se repetem juntos (combina com os períodos). P2, m.
- **Períodos do dia na Agenda e na Busca** (hoje só em Hoje, Tarefas e Hábitos). P3, p.

### Hábitos
- **Lembrete por hábito**, não só por tarefa. P1, m. É o que faz hábito pegar.
- **Pausa sem perder a sequência** (férias, doença): "dia de descanso". P2, p.
- **Revisão mensal:** o que melhorou e o que piorou, em texto curto. P3, m.

### Dinheiro
- **Orçamento por categoria no Hoje:** "faltam R$ X em Mercado este mês". P2, p.
- **Recorrentes automáticas:** assinaturas e aluguel viram lançamento sozinhas. P1, m.
- **Importação de extrato:** lembrar o formato de cada banco; aceitar PDF de fatura (difícil). P3, g.
- **Conexão direta com bancos (Open Finance)** via agregador, para não importar arquivo. É o recurso que mais encanta, e o que mais custa e exige cuidado jurídico. P3, g.
- **Relatório do mês em PDF**, para quem declara imposto ou presta contas a alguém. P3, m.

### Treinos
- **Animações para os outros 55 exercícios** e revisão de especialista (acima). P2, g.
- **Programas** (4 semanas, com progressão) além de fichas soltas. P2, g.
- **Medidas e peso** com gráfico. P2, m.
- **Descanso na tela bloqueada** (notificação com contagem). Depende do celular. P3, m.

### Casal, Família e Kids
- **Convite por WhatsApp** (botão que abre a conversa com o link). P1, p.
- **Mesada automática** no Modo Kids ligada às missões. P2, m.
- **Revisão jurídica do Modo Kids** (consentimento do responsável, retenção). P1, externo.

### Grupos
- **Desafios** com começo e fim (30 dias de corrida) e um quadro simples, sem competição obrigatória. P2, g.
- **Mensagem de incentivo** de um toque ("bora!") entre membros, sem chat aberto (evita moderação). P3, m.
- **Avisos do grupo:** "Bia treinou hoje". Cada pessoa liga ou não. P2, m.

### Avisos e uso sem internet
- **Confirmar a entrega real dos avisos** em Android, iPhone (exige instalar na tela inicial) e computador. P1, p.
- **Aviso por e-mail** como alternativa quando o celular não recebe. P2, m.
- **Indicador claro do que ainda não subiu**, com botão "tentar agora". Existe uma faixa; falta o detalhe. P3, p.

### Conta, perfil e dados
- **Trocar e-mail e senha dentro do app**, com o e-mail confirmando. P1, m.
- **Entrar com Google** e **link por e-mail** (sem senha). Reduz desistência no cadastro. P2, m.
- **Sessões ativas:** ver e encerrar outros aparelhos. P3, p.

### Aparência e acessibilidade
- **Tamanho do texto** ajustável. P1, p.
- **Auditoria de acessibilidade** com leitor de tela (VoiceOver, TalkBack): ordem de foco, nomes dos botões, contraste no escuro. P1, m.
- **Inglês e espanhol:** só depois de validar em português. P3, g.

### Área pública e crescimento
- **Capturas de tela reais** de cada área no lugar da amostra ilustrativa. P1, p.
- **Perguntas frequentes** e **contato**, quando houver quem responda. P1, p.
- **Páginas por situação**: "organizar as contas da casa a dois", "treinar sem sinal na academia". Busca orgânica. P2, m.
- **Convite com recompensa** (indique e ganhe um mês), quando houver planos. P3, m.

### Administração
- Painel hoje só lê. **Ações** (conceder teste, cortesia, pausar) quando a cobrança existir. P2, m.
- **Suporte:** o administrador ver, com a pessoa autorizando, o erro que ela teve (hoje o registro de erros é só da própria pessoa). P2, m.
- **Métricas de uso** sem rastrear pessoas: "quantos usaram Treinos esta semana". P2, m.

---

## 2. Coisas novas

Ordenadas pelo que mais combina com o que o Aurevo já é.

1. **Captura rápida por foto, voz ou texto** (a tabela de entrada já prevê esses jeitos): "comprar leite e ligar pro Zé amanhã" vira duas tarefas, e a foto de um recibo vira lançamento. Precisa de um provedor de IA. P2, g.
2. **Assistente que responde** "quanto gastei em mercado este mês?" ou "o que tenho amanhã?". Usa só os dados da pessoa e mostra de onde tirou. P2, g.
3. **Saúde leve:** água, sono, humor e peso, como hábitos com gráfico próprio. P2, m.
4. **Metas de vida** que juntam tarefas, hábitos e dinheiro ("viajar em julho"). P2, g.
5. **Casa:** manutenções recorrentes (filtro, revisão), contas da casa e garantias. P3, m.
6. **Pets:** vacinas, remédios, consultas (o tipo de item já existe no banco). P3, m.
7. **Painel para aparelho compartilhado** (tablet na cozinha com a lista e as missões). P3, m.
8. **Widgets e atalhos** no celular (exige empacotar como aplicativo). P3, g.
9. **Aplicativo nas lojas** (Android e iPhone) empacotando a versão web. Só depois de validar uso. P3, g.

---

## 3. Dinheiro do produto: provedor de pagamento

Você citou **Asaas, Stripe ou semelhante**. Resumo para decidir; **confirme taxas e regras atuais
nos sites antes**, porque mudam.

| | Asaas | Stripe | Outros (Mercado Pago, Pagar.me, Iugu) |
| --- | --- | --- | --- |
| Foco | Brasil | Global | Brasil |
| Pix e boleto recorrentes | Sim, é o ponto forte | Pix sim; boleto e recorrência exigem mais configuração | Variam |
| Cartão recorrente | Sim | Sim, excelente | Sim |
| Nota fiscal | Tem integração para emitir | Não emite; precisa de outro serviço | Variam |
| Para desenvolver | Boa API e avisos automáticos (webhooks) | Documentação e ferramentas muito boas | Média |
| Quando escolher | Público brasileiro, quer Pix/boleto e nota no mesmo lugar | Pretende vender fora do Brasil ou prioriza cartão e experiência de checkout | Se já tem conta ou preço melhor |

**Minha recomendação:** **Asaas** para começar (público brasileiro, Pix e boleto, nota fiscal), com o
código escrito de modo que trocar de provedor seja pequeno (uma camada "provedor" e o resto não
depende dele). Se um dia vender fora, soma-se Stripe.

**O que precisa estar pronto antes de qualquer provedor:** conta de empresa ou MEI, contador para
emissão de nota, termos e privacidade aprovados, e a decisão dos planos (ver
`docs/product/administracao-e-assinaturas.md`).

**Ideia de planos (para você ajustar):** manter o uso pessoal **generoso e gratuito**; cobrar o que
tem custo e valor de grupo: Casal e Família com Modo Kids, grupos grandes, importação de extrato e
histórico longo. **Nunca** cobrar por exportar ou excluir os próprios dados, nem pelo Modo Kids básico.

---

## 4. Ordem que eu seguiria

1. **Semana 1 (confiança):** colar e-mails, trocar chaves, testar no celular, capturas reais na área pública, tamanho do texto, lembrete por hábito.
2. **Semanas 2 a 4 (base para crescer):** termos e privacidade (em paralelo, com advogado), verificação em duas etapas do admin, limite de tentativas, alertas, CI com as suítes, trocar e-mail e senha.
3. **Depois:** recorrentes automáticas, convite por WhatsApp, lista por link, avisos de grupo.
4. **Só então:** planos e cobrança (Asaas), captura por voz e foto, assistente.

> Quer que eu comece por algum item? Os de **P1 e esforço p** são os que dão mais retorno pelo menor custo.

---

## 5. Mapeado para os próximos passos (decidido em 03/12/2026)

- **Entrar com Google e por link no e-mail** (login sem senha): reduz desistência no cadastro. Depende de
  ativar o provedor no painel do Supabase, de ter o domínio definitivo (URLs de retorno) e de manter o
  CAPTCHA no radar.
- **Open Finance** (puxar o extrato do banco): provedor pago, segredos novos, parecer jurídico. Fica depois da
  importação por arquivo.
- **Fora do escopo por ora:** captura rápida por texto, voz ou foto; assistente; cobrança de planos; Play Store;
  alerta por e-mail de falhas; CAPTCHA no cadastro (só a senha mínima de 8 no painel).

---

## 6. Lote de 03/12/2026 (melhorias e coisas novas)

| Item | Estado | Onde |
| --- | --- | --- |
| Senha mínima de 8 no Supabase | **Depende de você** (painel: Authentication → Sign In / Providers → Email) | `docs/tech/auditoria-de-seguranca.md` |
| Sequência do grupo respeita a pausa | Feito | RN-140, `group_feed` (migração 42) |
| Lista de compras por link, sem conta | Feito (link secreto, validade, revogação) | RN-165, `/listas/compartilhar`, `/l/[token]` |
| Assinatura do calendário | Feito (endereço .ics secreto, revogável) | RN-165, `/agenda/assinar` |
| Deslizar para marcar hábito | Feito; **falta testar num celular de verdade** | RN-166 |
| CSP sem `unsafe-inline` nos scripts | Feito (nonce por pedido no `proxy.ts`) | `docs/tech/auditoria-de-seguranca.md` |
| Acessibilidade | Auditoria automática (axe-core, WCAG 2.1 A/AA, claro e escuro, 26 telas): 0 violações. **Falta teste com leitor de tela real** (TalkBack, VoiceOver) | `e2e/a11y.mjs` |
| Suítes de navegador no repositório | Feito (`e2e/`); **CI depende de um projeto Supabase de teste e de 4 segredos** | `docs/tech/suites-de-navegador.md` |
| Saúde leve (água, sono, humor) | Feito | RN-160, `/saude` |
| Metas de vida | Feito | RN-162, `/metas` |
| Casa e pets | Feito (tarefas com etiqueta; sem tabela nova) | RN-161, `/casa` |
| Programas de treino | Feito (sem as animações dos outros 55 exercícios, que pedem revisão profissional) | RN-163, `/treinos/programa` |
| Desafios de grupo | Feito (sem ranking; só o Dono cria) | RN-164, página do grupo |
| Open Finance | **Mapeado** (provedor pago e parecer jurídico) | seção 5 |
| Entrar com Google ou link no e-mail | **Mapeado** | seção 5 |
