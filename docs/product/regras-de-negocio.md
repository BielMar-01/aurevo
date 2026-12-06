# Regras de negócio

Convenções: **RN-xxx** identifica cada regra. Valores marcados com **[padrão]** são sugestões ajustáveis. Itens marcados **[decidir]** dependem de resposta do dono do produto (ver `planning/decisoes-e-pendencias.md`).

## 1. Conta e perfil
- RN-001 Cada pessoa tem uma conta própria (e-mail/login) e um **espaço Pessoal** criado automaticamente, privado e impossível de compartilhar por inteiro.
- RN-002 Crianças são perfis dependentes, sem e-mail, vinculados a um responsável (RN-081).
- RN-003 Excluir a conta apaga os dados pessoais; as tarefas e listas que a pessoa compartilhou em espaços permanecem anonimizadas como "ex-membro". Lançamentos são pessoais e são apagados, mesmo os marcados no acerto. *(Decidido em 2026-11-28.)*
- RN-004 A pessoa pode exportar todos os seus dados.

## 2. Espaços e papéis
- RN-010 Tipos de espaço: Pessoal, Casal, Família, Casa, Viagem.
- RN-011 Papéis: **Dono** (gerencia membros e configurações), **Membro** (usa e edita o que é compartilhado), **Responsável** (como Membro, mais aprova missões Kids), **Dependente** (criança).
- RN-012 Casal tem no máximo 2 pessoas, e cada pessoa participa de um Casal por vez. *(Decidido em 2026-11-28.)* Família e Casa não têm limite fixo.
- RN-013 O Dono não sai enquanto houver outras pessoas: precisa transferir a posse antes.
- RN-014 Cada pessoa vê, na tela, apenas os espaços de que participa.

## 3. Convites
- RN-020 O convite é gerado por Dono ou Responsável, com código curto, link e QR.
- RN-021 Vale por **7 dias** **[padrão]**, uso único, e pode ser cancelado a qualquer momento.
- RN-022 Antes de aceitar, a pessoa vê só: tipo do espaço, quem convidou e o que o espaço usa. Nenhum dado do espaço aparece.
- RN-023 Quem aceita precisa de conta (pode criar na hora) e escolhe o que compartilha. Tudo que não for marcado fica **desligado** (RN-031).
- RN-024 Quem entra vê o que está marcado como compartilhado no espaço, inclusive o que já existia. O acerto de despesas conta só o que o par atual lançou depois de formado. *(Decidido em 2026-11-28.)*
- RN-025 Conexão entre contas exige aceite explícito dos dois lados; não há aprovação extra do Dono além do convite **[decidir]**.
- RN-026 Sair do espaço: a pessoa leva o que é dela; o que foi compartilhado e já virou histórico do espaço permanece. Desliga todos os compartilhamentos dela.

## 4. Visibilidade e privacidade
- RN-030 Todo item (tarefa, transação, meta, etc.) pertence a um espaço, tem dono e visibilidade: **Só você** ou **Compartilhado**.
- RN-031 Quem vê aparece sempre na hora de criar. Quem tem Casal ou Família escolhe, em Espaços, onde nascem tarefas, hábitos e itens de lista novos; sem escolha, vale o Casal ou, sem ele, a Família, e cada item pode ser marcado "Só você". Quem sai do espaço escolhido volta para "Só você". Dinheiro e tudo o que não for desses três tipos continua nascendo "Só você", e nada do que já existe muda sozinho. *(Mudado em 2026-11-30 a pedido do dono do produto; antes, todo item nascia "Só você".)*
- RN-032 Itens "Só você" nunca aparecem para outros membros, nem como lacuna ou contagem.
- RN-033 **Só o resumo:** o dono publica um item de resumo (ex.: "Lazer pessoal do mês: R$ 412") derivado do dado privado; os detalhes continuam privados.
- RN-034 Itens compartilhados podem ser editados por qualquer membro do espaço, exceto exclusão definitiva (só quem criou ou o Dono).
- RN-035 Mudar a visibilidade de um item é imediato e reversível; ao voltar para "Só você", os outros deixam de vê-lo.

## 5. Tarefas, rotina, hábitos, leitura e estudo
- RN-040 **Tarefa:** título, espaço, data/hora opcional, repetição opcional, conclusão com data. Concluir é reversível.
- RN-041 **Hábito:** meta de frequência; marcar o dia soma à sequência. A sequência é mostrada de forma positiva; falhar reinicia sem punição visual **[padrão]**.
- RN-049 **Hábito com meta (rastreador):** quantidade, unidade opcional, começo e fim (até uns três anos), como "156 capítulos de 01/01/2027 a 31/12/2027". Cada dia guarda quanto foi feito e pode ser corrigido; dia futuro não. Num hábito compartilhado, cada um escolhe na meta: cada pessoa a sua, ou em conjunto, somando o que todas fazem. O ritmo esperado é linear no período, e o texto é sempre positivo. Cada dia pode ter uma anotação, visível só para quem a escreveu. A meta sai da frente quando o período termina ou no dia seguinte à conquista, e pode ser repetida no ano seguinte. *(Decidido em 2026-11-30.)*
- RN-042 **Meta de vida:** título, prazo opcional, progresso manual ou por marcos.
- RN-043 **Leitura:** livro com total de páginas e página atual; progresso em %.
- RN-044 **Estudo:** matéria com meta semanal em minutos; registrar tempo soma ao progresso da semana.
- RN-045 **Listas** (mercado, tarefas da casa, desejos): itens marcáveis; lista de mercado tem preço estimado por item e total estimado. O que já foi comprado numa lista é sugerido de novo, só para quem vê aquela lista. Ao marcar itens, a pessoa pode registrar o total da compra em Dinheiro; nada é lançado sem confirmação. Cada item tem uma ilustração, sugerida pelo nome, ou uma foto de quem o criou. *(Decidido em 2026-11-30.)*
- RN-046 Item adicionado por voz/texto ("comprar leite e café") cria um item por produto na lista indicada; sem lista indicada, vai para a lista de mercado do espaço de uso mais provável e a Aurevo informa onde colocou.
- RN-047 **Casa e pet:** cuidados com data e recorrência (vermífugo, vacina, troca de filtro). Aparecem em Hoje conforme a proximidade e geram lembrete.
- RN-048 Tarefa da casa pode ter responsável (um membro) e rodízio opcional.
- RN-114 Tarefa pode ter horário; com os avisos ativados, o lembrete sai nesse horário, para quem a tarefa é. Tarefa vencida ou do dia pode ser adiada para amanhã ou para a semana seguinte, mantendo o horário. *(Decidido em 2026-11-30.)*

## 6. Dinheiro
### 6.1 Cadastros
- RN-050 Contas (corrente, carteira, poupança) e cartões são cadastrados à mão no MVP; importação automática vem depois.
- RN-051 Valores em **centavos inteiros**, moeda BRL. Despesa é negativa, receita positiva.
- RN-052 Categorias padrão editáveis (Alimentação, Mercado, Transporte, Moradia, Saúde, Assinaturas, Lazer, Compras, Outros).

### 6.2 Lançamentos
- RN-053 Um lançamento tem valor, data, categoria, conta/cartão, descrição, origem (texto, áudio, foto, web, WhatsApp) e visibilidade.
- RN-054 Lançamento sem categoria clara fica **"Confirmar"** e nunca é gravado como definitivo sem confirmação (RN-090).
- RN-055 Compra **parcelada** cria N parcelas futuras; o impacto no mês é só a parcela do mês, e o total assumido é mostrado.
- RN-056 Desfazer um lançamento é permitido; a exclusão é lógica (mantém histórico de auditoria). Em tarefas, hábitos e itens de lista, a tela oferece "Desfazer" logo depois de excluir.
- RN-057 Gasto no cartão entra na fatura aberta do cartão, não reduz o saldo até o pagamento da fatura.

### 6.3 Dinheiro realmente livre
- RN-060 **Fórmula:** `livre = saldo − contas pendentes − fatura − reservado para metas − despesas previstas − margem de segurança`.
- RN-061 **Saldo** = soma das contas correntes e carteiras (não inclui investimentos nem poupança de meta).
- RN-062 **Contas pendentes** = contas a pagar com vencimento até o fim do período de referência: **até a próxima receita esperada [padrão]**, contando o dia dela; sem receita anotada nos próximos 62 dias, os próximos 30 dias. Opções: fim do mês ou 30 dias. A tela sempre diz até quando contou. A fatura do cartão, os orçamentos e as metas continuam valendo por mês. *(Decidido em 2026-11-30.)*
- RN-063 **Fatura** = fatura aberta/fechada ainda não paga.
- RN-064 **Reservado para metas** = aporte mensal planejado das metas, ainda não aportado no mês.
- RN-065 **Despesas previstas** = recorrentes e estimadas do período ainda não lançadas. Um gasto lançado **consome** a previsão correspondente; só o excedente reduz o livre.
- RN-066 **Margem de segurança** = o maior entre um valor fixo configurável e 5% da renda média mensal **[padrão]**.
- RN-067 Valores a receber de terceiros **não** entram no livre até serem recebidos; aparecem à parte ("A receber").
- RN-068 A tela sempre mostra as linhas do cálculo e **"baseado em X de Y fontes"** (contas conectadas/cadastradas).
- RN-069 Se o livre for negativo, a tela mostra "faltam R$ X" em aviso (âmbar), não em vermelho; vermelho é só para atraso e erro.

### 6.4 Quem me deve, divisão e acerto
- RN-070 **Dividir um gasto** com outra pessoa: minha parte vira despesa; a parte da outra vira **valor a receber**. O livre cai só pela minha parte e a diferença volta quando a pessoa pagar (RN-067).
- RN-071 Marcar "recebi" move o valor para o saldo da conta escolhida e baixa o recebível.
- RN-072 "Lembrar" gera uma mensagem gentil em rascunho; **nada é enviado sem a aprovação do usuário**.
- RN-073 **Acerto do casal:** soma o que cada um pagou das despesas compartilhadas do mês e divide por igual **[padrão; opção proporcional à renda]**; mostra quem transfere quanto. "Marcar como acertado" apenas registra; a Aurevo não move dinheiro.

### 6.5 Metas financeiras e simulador
- RN-074 Meta: valor-alvo, valor atual, aporte mensal; mostra % e estimativa de meses restantes (`ceil((alvo − atual) / aporte)`).
- RN-075 Aportar reduz primeiro o "reservado" do mês; se já estava reservado, o livre não muda.
- RN-076 **Simulador "Posso comprar?":** à vista, o impacto é `livre − valor`; parcelado, é `livre − parcela`, mostrando também o total assumido. Cabe se o livre resultante ≥ 0. A simulação **nunca grava nada**.

### 6.6 Fechamento e alertas
- RN-077 **Fechamento mensal guiado:** revisar pendências, categorizar o que ficou "Confirmar", conferir metas, ver resumo e comparar com o mês anterior.
- RN-078 Alertas explicáveis, cada um dizendo o motivo: conta vence em 3 dias; fatura passa de 70% do limite definido; livre abaixo da margem; meta atrasada; gasto atípico (acima de 2× a média da categoria). **[padrões]**
- RN-079 Cada alerta pode ser silenciado por tipo.

## 7. Assistente e caixa de entrada
- RN-090 **A IA interpreta; o sistema calcula.** Toda entrada vira um rascunho estruturado; só vira registro após confirmação do usuário.
- RN-091 O rascunho mostra valor, data, categoria, conta, divisão e origem, com indicação "Certo" ou "Confirmar".
- RN-092 Ações: **Registrar**, **Editar**, **Descartar**. Rascunhos sem resposta expiram em 7 dias **[padrão]**.
- RN-093 Entradas aceitas: texto, áudio (transcrito), foto de comprovante, PDF e, depois, WhatsApp via n8n. Todas usam a mesma caixa de entrada e as mesmas regras.
- RN-094 Cada entrada tem **chave de idempotência**; reenviar a mesma mensagem não duplica registro.
- RN-095 Perguntas ("quanto tenho livre?", "quem me deve?", "quais contas vencem amanhã?") são respondidas com os dados reais, sem gravar nada.
- RN-096 Se a IA não entender, diz que não entendeu e sugere exemplos; nunca inventa valor.
- RN-097 A resposta cita a origem dos números (as linhas do cálculo) quando envolver dinheiro.
- RN-098 Pedidos sobre dados privados feitos num espaço compartilhado respeitam a visibilidade: a IA só usa o que o usuário pode ver naquele contexto.

## 8. Modo Kids
- RN-080 A criança é um perfil dependente sem e-mail; o modo Kids roda na sessão do responsável e usa PIN de 4 dígitos para voltar ao modo adulto (5 erros bloqueiam por 15 min **[padrão]**).
- RN-081 O consentimento do responsável é registrado (LGPD, menores) antes de criar o perfil.
- RN-082 **Obrigações** (escovar os dentes) não geram pontos; **extras** geram pontos. O responsável define qual é qual.
- RN-083 Estados da missão: `a fazer → aguardando aprovação → aprovada` (ou volta a `a fazer` se recusada, com mensagem gentil e sem punição visual).
- RN-084 Só **Responsável/Dono** aprova ou recusa; a aprovação é idempotente (não duplica pontos).
- RN-085 **Teto diário** de pontos (30 **[padrão]**); pontos acima do teto não são concedidos.
- RN-086 Pontos ficam num **razão** (somente acréscimos e resgates); o saldo nunca é negativo.
- RN-087 **Resgate** exige confirmação do responsável e saldo suficiente. Recompensa em dinheiro vira **crédito virtual** registrado; a Aurevo **não movimenta dinheiro**, os responsáveis pagam por fora.
- RN-088 Sem ranking entre irmãos, sem visual de punição, linguagem simples e alvos de toque de 56 px.
- RN-089 Missões se renovam por dia ou por semana conforme a configuração; missões não feitas não acumulam dívida.

## 9. Offline e sincronização
- RN-100 O app instalado abre e funciona sem internet com os dados do último sincronismo.
- RN-101 Mudanças feitas offline entram numa **fila** com id de operação; ao reconectar, são enviadas em ordem e sem duplicar.
- RN-102 Offline é permitido para: marcar tarefa/hábito/item/missão, registrar gasto por texto (rascunho local), pagar conta, marcar recebido. Foto e áudio ficam guardados e são processados ao reconectar.
- RN-103 Exigem internet: convidar, aceitar convite, aprovar missão em outro aparelho, sincronizar com bancos.
- RN-104 Conflito em campo simples: última escrita vence. Contadores (pontos, aportes) combinam por **operação**, não pelo valor final.
- RN-105 A tela mostra "Sem conexão" e quantas ações aguardam envio; depois confirma o total sincronizado.
- RN-106 Ao sair da conta, o cache e a fila locais são apagados.

## 10. Notificações
- RN-110 Tipos: contas a vencer, tarefas do dia, hábitos, cuidados da casa/pet, missão aguardando aprovação, convite recebido, valor recebido, tarefa deixada com a pessoa, novidades no que é compartilhado (agrupadas) e resumo da semana. Cada tipo pode ser desligado.
- RN-118 **Cartões:** a tela mostra o total devido, as faturas atuais, o limite usado e, para cada compra parcelada, quantas parcelas faltam, o valor por mês, o total e o que falta. "Parcelas por mês" agrupa pelo mês em que a fatura vence. Uma parcela "já entrou" quando a data dela chegou: o pagamento é da fatura inteira, não de cada parcela. *(Decidido em 2026-11-30.)*
- RN-117 **Inclusão em modal:** tudo o que se inclui ou edita (lançamentos, contas, metas, tarefas, hábitos, itens, listas e Modo Kids) abre numa janela sobre a tela atual. Ela fecha ao salvar e confirma; com erro, continua aberta com o que foi digitado. Tocar fora não fecha. Telas de preferências continuam na própria página. *(Decidido em 2026-11-30.)*
- RN-115 **Histórico de atividades:** no que é compartilhado, o Casal e a Família veem quem criou, concluiu, marcou ou excluiu, por 90 dias. O que é "Só você" nunca é registrado, e um item que volta a ser "Só você" sai do histórico. Entradas e saídas da conta não são registradas. *(Decidido em 2026-11-30.)*
- RN-116 **Resumo da semana:** o que foi feito nos últimos 7 dias, as metas em andamento e o que vem nos próximos 7, com texto sempre positivo. A pessoa escolhe o dia e a hora do aviso (início: domingo, 18h). *(Decidido em 2026-11-30.)*
- RN-111 Horário de silêncio configurável; notificação sempre diz o motivo.
- RN-112 Itens "Só você" nunca geram notificação para outras pessoas.
- RN-113 Pedido de permissão de notificação e de instalação do app só depois do primeiro valor percebido.

## 11. Segurança, LGPD e auditoria
- RN-120 Toda leitura/escrita passa por regras de acesso no banco (RLS); a chave de serviço nunca vai ao navegador.
- RN-121 Dados de crianças: coleta mínima, consentimento registrado, sem anúncios nem perfilamento.
- RN-122 Registro de auditoria das ações sensíveis (convite, saída, aprovação, resgate, exclusão).
- RN-123 O usuário pode revogar compartilhamentos, exportar e apagar seus dados.

## 12. Planos e cobrança **[decidir]**
- RN-130 Modelo de preço (por espaço, por usuário ou por família) ainda não definido; o sistema deve permitir limitar recursos por plano sem alterar as regras acima.

## 13. Pausa, orçamento, medidas e resumo do dia (P2, 03/12/2026)
- RN-140 **Pausa de hábito:** a pessoa pode pausar um hábito de uma data a outra (até 120 dias). Na pausa o hábito não vale: some de Hoje, não avisa (nem no horário, nem no resumo) e a sequência continua de onde parou. Com "vezes por semana", os dias pausados saem da conta da semana (a meta cai para o que ainda cabia) e uma semana inteira pausada não conta nem quebra a sequência. Hábitos de meta com quantidade não usam pausa. Em Grupos, a sequência mostrada aos outros também respeita a pausa.
- RN-141 **Orçamento no Hoje:** o cartão "Orçamento do mês" mostra as 3 categorias mais apertadas, com o que falta (ou quanto passou) e uma barra; só aparece para quem definiu orçamento e acompanha o dinheiro livre. Usa a mesma conta do planejamento (RN-065).
- RN-142 **Medidas do corpo:** peso, cintura, peito, quadril, braço e coxa, com uma casa decimal. Uma medida por tipo e dia (registrar de novo no mesmo dia troca o valor). São só da própria pessoa: não vão para Casal, Família ou Grupos, entram na exportação e saem com a conta. A mudança mostrada compara a última medida com a última anterior ao período de 30 dias.
- RN-143 **Resumo do fim do dia:** aviso opcional, desligado de início, na hora escolhida em Avisos. Diz o que foi feito hoje e o que vem amanhã (tarefas e contas), em tom positivo; sem nada a contar, não envia. Vale até a meia-noite: se cair no silêncio, não chega no dia seguinte.
- RN-150 **Etiquetas:** uma tarefa pode ter até 5 etiquetas (até 20 letras, sem repetição, em minúsculas). Servem para filtrar em Tarefas e entram na busca. Só em tarefas.
- RN-151 **Etapas:** uma tarefa pode ter até 20 etapas (subtarefas) de até 100 letras, marcáveis uma a uma nos detalhes, com o andamento ("2 de 4 etapas") na linha. Etapas **não combinam com repetição**: a próxima vez já viria com as etapas marcadas. Editar o texto das etapas mantém o que já estava feito nas linhas que não mudaram. Em tarefa compartilhada, duas pessoas marcando etapas diferentes não se sobrescrevem.
- RN-152 **Rotinas:** "Montar uma rotina" (Tarefas) cria de uma vez uma tarefa repetida por linha, na parte do dia escolhida (manhã, tarde ou noite) e nos dias escolhidos (todos, segunda a sexta, fim de semana), com um modelo de partida editável. Cada tarefa é comum depois de criada; não há "rotina" guardada como conjunto.
- RN-153 **Calendário externo:** a Agenda baixa um arquivo .ics com as tarefas e contas em aberto que têm data (sem valores em reais) e importa um .ics de outro calendário, mostrando antes o que entra. Repetições simples (diária, semanal com dias, mensal, com intervalo e fim) são traduzidas; as outras entram só na primeira vez. O que já existe com o mesmo título e dia não duplica. A importação lê o arquivo no aparelho; nada é enviado a terceiros. A assinatura por link está em RN-165.

## 14. Saúde leve, metas, casa e pets, programas, desafios e links (03/12/2026)
- RN-160 **Saúde leve:** água (copos, de 0 a 40), sono (horas, com uma casa, de 0,5 a 24) e humor (1 a 5). Um valor por tipo e dia (registrar de novo troca). São só da própria pessoa: não vão para Casal, Família ou Grupos, entram na exportação e saem com a conta. A média considera só os dias com registro. O peso e as medidas continuam em Treinos, Evolução.
- RN-161 **Casa e pets:** cuidados da casa (filtro de água, ar-condicionado, dedetização…), dos bichos (vacina, vermífugo, banho e tosa…) e garantias. Cada cuidado é uma tarefa comum (lembrete, repetição, compartilhamento, editar e adiar como qualquer outra) com a etiqueta `casa`, `pet` (mais o nome do bicho) ou `garantia`; não existe tabela nova. Os modelos repetem a cada N meses. Em garantia, a pessoa informa quando ela vence: a tarefa cai 30 dias antes (ou hoje, se faltar menos) e o título traz a data de vencimento. A tela reúne as tarefas em aberto com essas etiquetas.
- RN-162 **Metas de vida:** até 30 metas por pessoa, cada uma com nome (até 100 letras), "por que importa" (até 300), data opcional e valor a juntar opcional. Uma meta liga até 30 tarefas e hábitos da própria pessoa. O andamento é a média entre a parte das tarefas (feitas de total) e a do dinheiro (guardado da meta, no máximo 100%); hábitos aparecem mas não entram na conta, porque são rotina. Sem tarefas nem valor, a meta não mostra porcentagem. Só da pessoa: não vai para Casal, Família ou Grupos, entra na exportação e sai com a conta. Excluir a meta ou tirar um item dela não apaga a tarefa nem o hábito; apagar a tarefa solta a ligação.
- RN-163 **Programas de treino:** a pessoa escolhe, para cada dia da semana, uma das suas fichas (ou descanso), por 1 a 12 semanas a partir de uma data, com um aumento de carga sugerido de 0 a 10% por semana. A tela mostra a semana atual, a ficha de hoje (com atalho para treinar), as próximas sessões e quantas sessões previstas já foram feitas (treino da mesma ficha no mesmo dia). A carga é só uma sugestão: nada é imposto ao treino. Até 10 programas por pessoa; só da pessoa; excluir o programa mantém os treinos já feitos.
- RN-164 **Desafios de grupo:** o Dono do grupo cria um desafio com nome (2 a 60 letras), o que conta (treinos ou marcações de hábitos), uma meta por pessoa (1 a 200) e um período de até 60 dias; até 10 por grupo. O andamento é calculado só com o que cada pessoa já escolheu mostrar ao grupo (nada novo é exposto): quem não compartilha o que o desafio mede aparece como "não compartilha". Não há ranking: cada pessoa vê a própria barra, e o total do grupo limita cada pessoa à própria meta. Todos do grupo veem os desafios; só o Dono cria e apaga. Apagar o grupo apaga os desafios.
- RN-165 **Links secretos:** (a) *Lista por link*: a pessoa escolhe uma lista (fixa ou criada), por quanto tempo vale (1, 7 ou 30 dias) e se quem abre pode marcar o que já comprou. Quem abre vê só aquela lista, sem conta; itens privados de outra pessoa do espaço não aparecem; marcar um item de outra lista não funciona. (b) *Assinatura do calendário*: um endereço .ics que o Google, a Apple ou o Outlook buscam sozinhos, com as tarefas e contas em aberto que têm data e são da própria pessoa (nada compartilhado por terceiros, sem valores em reais). O endereço traz 256 bits aleatórios e é a senha: o banco guarda só o hash e o endereço é mostrado uma vez só, na criação. Quem criou desliga na hora; até 10 links de lista e 3 assinaturas ativos por pessoa. As páginas e o .ics saem sem indexação e sem enviar o endereço no cabeçalho de origem.
- RN-166 **Deslizar para marcar:** no celular (toque), deslizar a linha de um hábito para a direita marca hoje e para a esquerda desmarca. Vale só com o dedo, só na horizontal e com um gesto de pelo menos 72 px; rolar a tela, gesto curto ou torto não fazem nada. O botão de marcar continua sendo o jeito principal (e o único para teclado e leitor de tela).
- RN-167 **Relatórios do administrador e contadores de uso:** o painel mostra só contagens: novos membros por dia, contas ativas, quem voltou depois de 7 dias, quantas pessoas usam cada função e quantas vezes cada tela abriu. A abertura de tela é contada **sem a pessoa e sem o conteúdo** (só o dia, o nome da função e o total), no máximo uma vez por aparelho, por tela e por dia. Cada consulta do relatório fica no registro do administrador. *(Decidido em 2026-12-04.)*
- RN-168 **Revisão semanal guiada** (`/resumo/revisao`): quatro passos curtos: o que deu certo, o que ficou para trás (cada tarefa atrasada pode ser feita, adiada para amanhã ou para a semana que vem, ou deixada), as metas e os próximos 7 dias. Respeita o filtro de área (Tudo, Pessoal, Trabalho). Em Hoje, no domingo e na segunda, aparece um convite, uma vez por semana; fazer a revisão antes, mesmo na sexta, tira o convite. Funciona sem internet e o registro de "revisada" fica só no aparelho. *(Decidido em 2026-12-04.)*
- RN-169 **Modo foco** (`/foco`): cronômetro de 15, 25, 45 minutos ou outro tempo (até 120), com uma tarefa opcional. Mantém a tela acesa quando o aparelho deixa, toca e vibra no fim e, se havia tarefa, oferece marcá-la como feita. Sobrevive a recarregar a tela e fica só no aparelho, junto com o total do dia. Com a tela apagada o aviso pode não tocar; o tempo continua certo ao voltar. *(Decidido em 2026-12-04.)*
- RN-170 **Área de trabalho (completa):** tarefas, hábitos e metas de vida têm a área Pessoal (padrão) ou Trabalho. O filtro Tudo, Pessoal ou Trabalho vale em Hoje, Tarefas, Hábitos, Metas, no foco, no resumo e na revisão da semana, e fica só no aparelho. Com o **expediente** ligado (Configurações → Expediente: horário e dias), cada dia começa na área do momento, Trabalho dentro do expediente e Pessoal fora; o que a pessoa tocar vale até o fim do dia. A **ordem dos blocos de Hoje** também é escolhida no aparelho (Configurações → Tela Hoje). *(Decidido em 2026-12-04.)*
- RN-171 **Lixeira de 30 dias:** tarefas, hábitos e itens de lista excluídos ficam na lixeira (Configurações → Lixeira) por 30 dias e podem voltar com um toque; depois, uma rotina diária os apaga de vez, com as marcações e as ligações a metas e grupos. Quem pode excluir um item compartilhado pode restaurá-lo. Dinheiro, contas e missões do Kids não passam pela lixeira. O desfazer de 10 segundos continua existindo. *(Decidido em 2026-12-04.)*
- RN-172 **Exercício próprio editável:** nome, músculo e modalidade podem ser mudados depois de criado. As fichas em que o exercício já está guardam o nome de quando entrou. *(Decidido em 2026-12-04.)*
- RN-173 **Foto em tarefa:** a pessoa que criou a tarefa pode anexar uma foto (até 300 KB, reduzida no aparelho), trocá-la ou retirá-la, nos detalhes da tarefa. Quem enxerga a tarefa enxerga a foto; só quem criou mexe nela. Precisa de internet para enviar. A foto de uma tarefa excluída fica guardada, mesmo depois de a lixeira apagar a tarefa, até a pessoa excluir a conta. *(Decidido em 2026-12-04.)*
- RN-174 **Pagamento sugerido:** em Hoje, a conta que vence hoje ou já venceu (e a receita esperada que chegou) mostra "Pagar R$ X com {conta}?" com um botão **Confirmar**. A conta sugerida é a última com que a pessoa pagou algo (guardada só no aparelho) ou, na primeira vez, a primeira da lista; "Pagar" continua abrindo a escolha de conta. **A Aurevo nunca lança sozinha**: sem o toque de confirmação, nada é registrado (RN de dinheiro já existente). *(Decidido em 2026-12-04.)*
- RN-175 **Compartilhar conquistas:** o botão "Compartilhar" (resumo da semana, sequência de um hábito a partir de 3 dias ou semanas, meta cumprida) monta no aparelho uma imagem com a marca nos formatos Instagram (feed e stories) e LinkedIn, com uma legenda sugerida que a pessoa pode editar. Abre o compartilhar do celular ou, sem ele, baixa a imagem e copia a legenda. **A Aurevo não publica por ninguém e não pede acesso às redes**; a imagem nunca leva valores de dinheiro nem nomes de outras pessoas, e nada é enviado ao servidor. *(Decidido em 2026-12-04.)*
- RN-176 **Perfil administrador de gestão:** quem é administrador entra direto em `/admin` (o aplicativo fica a um toque), com verificação em duas etapas obrigatória no banco para toda ação. O painel mostra visão geral (assinaturas por estado e o que pede atenção: pagamento em atraso, teste ou cortesia acabando, e-mail não confirmado), relatórios de uso, contas com ficha, assinaturas por estado (as em atraso primeiro), planos, registro de ações e, só para o administrador geral, administradores. As ações sobre uma assinatura (teste, cortesia, pausa, reativação, cancelamento) pedem **motivo** (3 a 200 letras) e vão para o registro; criar e editar planos e dar ou retirar acesso são só do administrador geral, que não pode retirar o próprio. O administrador vê **só metadados**: nunca tarefas, hábitos, lançamentos, treinos, fotos nem notas, e não existe "entrar como a pessoa". *(Decidido em 2026-12-04.)*
- RN-177 **Subtarefas:** uma tarefa pode ser quebrada em até 30 subtarefas, de um nível só (subtarefa não tem subtarefa). Cada subtarefa é uma tarefa de verdade: pode ter data, hora, etiqueta e responsável próprios, ser feita, adiada, editada e excluída. Sem data, ela vive dentro da tarefa mãe (nos detalhes dela); com data, aparece também sozinha nas listas e na Agenda, com "↳ de {mãe}". A mãe mostra "x de y subtarefas". Nasce no mesmo espaço e com a mesma visibilidade da mãe e herda a área (Pessoal ou Trabalho); só quem criou a mãe acrescenta, mas quem vê pode marcar. Concluir todas **não conclui** a mãe sozinha. Excluir a mãe tira as subtarefas junto e restaurá-la as traz de volta (lixeira de 30 dias); mover a mãe de espaço leva as filhas. **Tarefa que se repete não tem subtarefas** (como as Etapas). As Etapas continuam existindo para listas simples dentro de uma tarefa. *(Decidido em 2026-12-04.)*
- RN-178 **Ficha mãe e subfichas:** a pessoa pode ter várias fichas mãe, como "Hipertrofia", cada uma com até 20 subfichas, como "Ombro", "Costas" ou "Tiro". A ficha mãe só guarda subfichas; os exercícios ficam nas subfichas, e só elas treinam (o treino leva o nome "Mãe · Sub"). Um nível só, no mesmo espaço e do mesmo dono; mudar a mãe de espaço leva as subfichas, e excluir a mãe exclui as subfichas. Fichas soltas, sem mãe, continuam existindo. *(Decidido em 2026-12-04.)*
- RN-179 **Exercícios, resumo e desenho do corpo:** o catálogo tem mais de 170 exercícios (academia, kettlebell, cross, lutas, corrida e mobilidade), cada um com um resumo curto de como fazer e o cuidado principal. No lugar das animações, cada exercício mostra o **corpo de frente e de costas, em relevo**, com o músculo principal em azul escuro e os de apoio em azul claro (o desenho vem do primeiro músculo do exercício). O resumo e o desenho aparecem na biblioteca, na ficha e no treino. Os resumos são orientação geral, não substituem um profissional. Exercícios criados pela pessoa mostram o desenho do músculo escolhido, sem resumo. *(Decidido em 2026-12-04.)*
- RN-180 **Treinar em carrossel:** durante o treino de séries, cada exercício ocupa uma tela inteira (desenho do corpo, resumo curto e as séries), e a última tela é o fim do treino (resumo, adicionar exercício, terminar ou descartar). A pessoa desliza para o lado ou toca nas setas e nos pontos; ao marcar a última série de um exercício, a tela segue sozinha para o próximo. Funciona sem internet. *(Decidido em 2026-12-04.)*
- RN-181 **Versão dos dados e cache:** cada pessoa tem uma versão que sobe a cada mudança no que ela enxerga (o que é dela e, no que é compartilhado, o que os outros membros mudam). Antes de refazer as consultas pesadas, o servidor compara a versão: se o aparelho já tem a atual, responde "não mudou" (304) e nada é recalculado nem baixado de novo. Vale para Hoje, Tarefas, Hábitos, Listas e Treinos (`/api/today`) e para o resumo do dinheiro (`/api/money`). O cálculo do Dinheiro também fica guardado na memória do servidor enquanto a versão não muda. Por segurança, tudo é refeito de qualquer jeito a cada 5 minutos e na virada do dia, e se a versão não puder ser lida o sistema faz tudo como antes. A versão não guarda conteúdo nenhum. O resumo de dinheiro continua **sem ser guardado no aparelho**: só fica na memória da aba, para voltar a Hoje sem esperar. *(Decidido em 2026-12-04.)*
- RN-182 **Dinheiro no celular:** no celular, o Dinheiro mostra uma parte por vez, com abas fixas no topo: Saldo (dinheiro livre, alertas e lançar), Contas, A pagar (contas, receitas esperadas e quem me deve; o número vermelho é de atrasadas) e Lançamentos. Os alertas mostram dois e escondem o resto atrás de "Mais N alertas"; as abas de cima (Resumo, Cartões, Lançamentos, Planejamento, Fechamento) correm de lado numa linha só. Nas telas largas aparece tudo de uma vez. *(Decidido em 2026-12-04.)*
- RN-183 **Valor inicial editável:** em Editar conta, o valor inicial (no cartão, "quanto devia no começo") pode ser corrigido junto com o nome, para qualquer tipo de conta. O saldo de hoje continua sendo o valor inicial mais os lançamentos, então mudar o inicial muda o saldo na mesma quantia, sem apagar nem mexer nos lançamentos. *(Decidido em 2026-12-06, a pedido de um usuário.)*
- RN-184 **Compartilhar, mais redes e o treino:** além do compartilhar do celular, o cartão tem atalhos para X, LinkedIn, Facebook, WhatsApp e Telegram, que abrem a publicação com a legenda pronta e baixam a imagem para a pessoa anexar (as redes não aceitam anexo por link; o Instagram só publica pelo compartilhar do celular ou com a imagem baixada). Um treino de séries terminado também pode ser compartilhado (minutos e séries, sem cargas). *(Decidido em 2026-12-06.)*
- RN-185 **Conexões com IA e API:** em Configurações → Conexões com IA, a pessoa cria chaves pessoais (nome, alcance e prazo) para ligar uma ferramenta de IA, pelo servidor MCP (`/api/mcp`) ou pela API (`/api/v1`). Alcances: só ler, ler e escrever (tarefas, hábitos e listas, sempre só da pessoa, "Só você") e, à parte, ver o dinheiro (**sempre só leitura**). A chave aparece uma única vez e fica guardada só como hash; vale 30 dias, 90 dias, 1 ano ou sem prazo; a pessoa revoga quando quiser, com efeito imediato; até 10 ativas; 120 chamadas por minuto por chave. Excluir pela IA vai para a lixeira de 30 dias; tarefa que se repete e meta de quantidade só pelo app; a IA nunca cria nem muda dinheiro. O administrador não vê chaves nem o que as IAs fizeram. *(Decidido em 2026-12-06.)*
- RN-186 **Compartilhar o dia:** em Hoje, quando já houve algo feito no dia (tarefa, hábito ou treino), aparece "Compartilhar meu dia", com o mesmo cartão e as mesmas redes do resumo da semana (RN-175 e RN-184). Respeita o filtro de área. *(Decidido em 2026-12-06.)*
