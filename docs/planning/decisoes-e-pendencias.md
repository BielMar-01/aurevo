# Decisões e pendências

## Decididas
- Reposicionamento para assistente de vida completo.
- Modelo Espaços + Itens; pessoal sempre privado por padrão.
- Marca: violeta + dourado, Manrope + Inter, sem gradientes, gasto comum nunca em vermelho.
- Web responsivo primeiro, depois PWA, depois mobile.
- Modo offline com fila própria sobre IndexedDB.
- Casal tem 2 pessoas; quem entra vê o que está compartilhado no espaço; excluir a conta mantém o compartilhado como "ex-membro" (2026-11-28).
- Numa lista compartilhada, qualquer um dos dois tira itens; tarefas seguem a RN-034.
- A criança pode usar um aparelho próprio, ligado por um código que o responsável gera e pode cancelar (2026-11-29).
- Visual "Caderno", claro por padrão, com tema escuro e automático (2026-11-30).
- O registro de falhas e o histórico de atividades não registram entradas e saídas da conta (2026-11-30).
- Tarefas e Hábitos têm telas próprias; Listas é uma aba de Tarefas; Espaços vai para o topo e o Assistente sai do menu até existir (2026-11-30).
- Tarefas, hábitos e itens de lista novos nascem no espaço que a pessoa escolher, com a opção "Só você" (RN-031, 2026-11-30).
- Numa meta de hábito compartilhada, escolhe-se em cada uma: cada pessoa a sua ou em conjunto (RN-049, 2026-11-30).
- Lote de 2026-12-14 (RN-187 a RN-196): visão Todas as listas, ícones e galeria por categoria, campos de texto que crescem, receitas, dias feitos nas metas, como fazer e variações dos exercícios, tipos de série, mini devocional e Dia do casal.
- **Receita é uma lista criada** marcada como receita (ingredientes são os itens; o passo a passo fica na lista). Não existia um recurso de receitas: o caminho mais simples foi estender as listas criadas (2026-12-14).
- **Ícone de lista só nas listas criadas.** As três fixas têm ícone fixo; mudar o delas exigiria guardar uma escolha por pessoa (2026-12-14).
- "Sem imagem" em itens e hábitos é guardada como `art:none`, para a ilustração sugerida pelo nome não voltar (2026-12-14).
- A série sempre é guardada com tipo; "de trabalho" é o padrão. Aquecimento e preparatória ficam fora do volume e dos recordes (2026-12-14).
- Variações são exercícios do catálogo agrupados em famílias, e não um campo dentro do exercício: assim cada uma tem texto próprio e entra na busca e nas fichas (2026-12-14).
- Devocional e Dia do casal usam listas fixas no app (versículos, frases, perguntas e tarefas), escolhidas pela data; não há conteúdo no banco, só as marcações (2026-12-14).
- Lote de 2026-12-14, segundo (RN-197 a RN-199): tarefa feita sai de Hoje (fica em "Feitas hoje", em Tarefas, com desfazer), Dia do casal some só para quem terminou as três partes (histórico em Espaços → Casal → Dias do casal) e todo treino terminado entra no histórico, mesmo sem séries (2026-12-14).
- **Treino sem série marcada:** guarda os exercícios do treino com a lista de séries vazia (a regra do banco passou a aceitar 0 a 20 séries, migração 66). Antes de guardar, o app pergunta. Só um treino sem exercício algum é descartado. Exercício sem séries não entra em gráficos nem recordes (2026-12-14).
- **Dia do casal: "respostas".** O app não guarda texto de resposta; o histórico mostra o texto de cada dia (calculado pela data), quem marcou cada parte e só isso. Guardar respostas escritas exigiria tabela e decisão de privacidade (cada um vê a do outro?) (2026-12-14).
- **Feita em Hoje:** o contador "X de Y feitas" continua contando o dia, mas a lista de Hoje mostra só as abertas (2026-12-14).
- O harness dos testes do banco ganhou um esquema `cron` de mentira, porque o PGlite lista o pg_cron como disponível e as migrações antigas agendam avisos (2026-12-14).

## Pendências do Casal
- Dia do casal (RN-213): as respostas escritas são só da pergunta (frase e tarefa não têm), de até 500 letras. Não há aviso de "o outro respondeu" (revelaria a existência da resposta antes de você escrever a sua). Quem sai do Casal e volta não recupera o que escreveu. O texto não é moderado nem criptografado além do que o banco já faz.
- Dia do casal: o histórico só abre com internet, olha os últimos 365 dias e não tem resposta escrita. Depois de terminar, só o "Desfazer" logo após a terceira marca traz o cartão de volta; o histórico não permite desmarcar.
- O compartilhamento continua item a item. No convite dá para escolher os totais por categoria ("Só o resumo") e o uso da renda na divisão (RN-023).
- "Só o resumo" mostra só o mês atual, por categoria; não há histórico nem outros tipos de resumo.
- Cada despesa guarda a divisão que valia quando foi marcada. Não há uma proporção diferente escolhida para uma despesa só. Na divisão pela renda, a média usada é a do momento em que a despesa é marcada.
- Registrar o acerto na conta é opcional e não comprova o pagamento. Um acerto só é desfeito se a outra pessoa não tiver o registro dela.
- Despesa já dividida em "Quem me deve" não entra no acerto.
- Conta da casa: só contas a pagar (não receitas). Quem paga é quem tem a conta pesando no dinheiro livre.
- Numa meta compartilhada, cada pessoa retira apenas o que guardou; quem sai deixa de contar no total.
- Hábito compartilhado: cada pessoa tem a própria sequência.
- Mudanças na lista compartilhada não geram aviso, e não há atualização em tempo real; com a tela aberta, a atualização leva até 30 segundos (Hoje e Listas).
- Quem entra num espaço vê o que já estava compartilhado nele (RN-024), inclusive o que veio de um par anterior.

## Em aberto (precisam de resposta do dono do produto)
1. Usuário âncora: indivíduo, casal ou família?
2. Vida inteira desde o dia 1 ou finanças + rotina primeiro?
3. Faixa etária do Modo Kids.
4. Preço por espaço ou por usuário?
5. Conexões exigem aprovação do dono?

## Pendências de Listas, tarefas e hábitos
- **Receitas:** não há porções, tempo de preparo, foto da receita nem conversão de medidas; os ingredientes são itens comuns (com quantidade). Reordenar é por setas, não arrastando. Duas pessoas editando os passos ao mesmo tempo: vale a última a chegar ao servidor (a lista toda de passos é trocada).
- **Todas as listas:** soma só o que falta comprar e não mistura espaços (Só minhas, Casal, Família). A soma lê quantidades como "2", "500 g", "1,5 kg", "1 l"; textos como "um pouco" aparecem como "sem quantidade exata". Para mudar um item é preciso abrir a lista dele.
- **Galeria de imagens:** as ilustrações novas são desenhos simples feitos no app, de uma revisão visual pela equipe de design. A tarefa aceita ilustração, mas não há sugestão automática pelo nome como nos hábitos.
- **Campos de texto:** só o nome, as etapas, os passos de receita e o "como fazer" cresceram; os demais campos (dinheiro, quantidade, etiquetas) continuam de uma linha.
- **Dias feitos:** num hábito com "vezes por semana", a meta em dias é aproximada (o menor entre as vezes e os dias livres de cada semana dentro do período).
- **Devocional:** os 60 versículos foram escritos de memória, no estilo da Almeida Revista e Corrigida, **sem indicar a tradução na tela**. **Precisa de decisão:** escolher a tradução (e conferir a licença) e revisar os textos antes de divulgar; depois, ampliar para 365 versículos, porque hoje o ciclo repete a cada 60 dias. Não há lembrete do devocional nem compartilhamento da ofensiva.
- **Dia do casal:** 60 frases, 60 perguntas e 60 tarefas (repete depois de 60 dias; ampliar). O texto de gênero é neutro ("obrigado(a)") por não haver o gênero das pessoas. Não há aviso nem histórico dos dias; o outro só vê o "já fez" do dia.
- **Exercícios:** o espaço de imagem e vídeo está pronto no código, mas nenhum exercício tem o material ainda; os textos de como fazer são os resumos do catálogo (até 180 letras) e os do exercício próprio. A conferência dos textos das novas variações por um profissional de educação física está pendente.
- **Testes do banco:** os 2 testes antigos de `money-complete.test.ts` foram corrigidos (o de saldo inicial seguia a regra anterior à RN-183; o de parcelas falhava por causa dele). A suíte do banco inteira passa. Em Windows, rodar tudo em paralelo às vezes derruba os workers do vitest; rodar por arquivo resolve.
- **Publicação:** a migração 66 (treino sem séries) precisa ser aplicada no banco de produção **antes** do push. Sem ela, um treino terminado sem séries marcadas é recusado pelo banco ao sincronizar. Ela só afrouxa uma regra e não muda dados existentes.
- **Publicação (anterior):** as migrações 59 a 65 precisam ser aplicadas no banco de produção **antes** do push, porque o site novo lê as colunas e tabelas delas (sem isso, o Hoje e o devocional não carregam). Foi o que aconteceu em 2026-12-14.
- As três listas fixas (Mercado, Casa, Desejos) não podem ser renomeadas nem excluídas. Numa lista criada, os itens mudam de "quem vê" só junto com a lista, e só quando todos são de quem a criou. Itens não mudam de lista.
- Um item anotado por texto com vários produtos não é separado (RN-046), o que fica com o Assistente.
- Tarefa concluída não é editada (reabra antes). Editar vale para a vez atual e as seguintes; as anteriores ficam como estavam. Não dá para pular uma vez sem concluir.
- Em edições ao mesmo tempo, vale a que chega por último ao servidor.
- Quando alguém sai do espaço, sai das tarefas abertas em que era responsável e do rodízio.
- Cuidados de casa e pet (RN-047) são tarefas que se repetem; o lembrete é o das tarefas do dia.
- A lista da Casa é só marcável, sem data. O que tem data ou repete é tarefa.

## Pendências do Dinheiro
- **RN-070 e RN-067 se contradizem.** Ao dividir um gasto, RN-070 diz que o dinheiro livre cai só pela minha parte; RN-067 diz que o valor a receber não entra no livre. Vale hoje a RN-067: o valor todo sai, e a parte do outro volta quando for recebida. Confirmar.
- Os campos antigos "reservado para metas" e "despesas previstas" saíram da tela: agora vêm das metas e dos orçamentos. As colunas continuam no banco, sem uso.
- Cartão: os juros são os que a pessoa informa (nada é calculado); a antecipação pega sempre as últimas parcelas; um cartão adicional não troca de cartão principal. Pagar a fatura abate primeiro o mais antigo.
- Estorno não vale em gasto dividido nem do casal. Compra com estorno só é desfeita depois de desfazer o estorno.
- Histórico de alterações: guarda os valores anteriores de lançamentos editados; aparece na tela de Lançamentos (até 200 por mês) e na exportação. Contas a pagar e metas não têm histórico.
- Em compra parcelada não mudam a data nem o cartão. Numa transferência de meta, só valor e data.
- "Posso comprar?": os próximos meses são uma estimativa (renda média, ou as receitas esperadas quando não há histórico) e não mostram o dinheiro livre futuro.
- Alertas aparecem só no app; com o app fechado, só o lembrete de conta a vencer. "Gasto fora do comum" precisa de pelo menos 3 gastos anteriores na categoria.
- Fechamento: não há fila "Confirmar" (RN-054), que depende do Assistente.
- A margem de segurança usa a renda dos 3 meses completos anteriores.

## Pendências da Família e do Modo Kids
- **Faixa etária e revisão jurídica (LGPD):** o texto de consentimento e o aviso do aparelho próprio foram escritos pela equipe de desenvolvimento e precisam de revisão antes de uso com crianças de outras famílias. **Até lá, o aparelho próprio é só para a família do dono do produto.** A tela avisa, mas o sistema não impede outras contas de usar.
- Aparelho próprio: quem tiver o aparelho vê e marca as missões daquela criança. Não há PIN nele. Um aparelho perdido é desligado pelo responsável no Modo Kids; sem internet, ele continua mostrando o que já tinha guardado. Até 5 aparelhos por criança; a lista não tem nome para cada um.
- No aparelho do responsável, o modo criança continua sendo uma trava de uso. Sair dele precisa de internet, porque o PIN é conferido no servidor.
- Missão marcada sem internet vale até 7 dias; depois disso é descartada com um aviso. A troca de pontos continua só com o adulto.
- Editar uma missão muda os pontos do que ainda está esperando aprovação.
- O aviso de missão aguardando aprovação aparece em Hoje e em Espaços e, para quem ativou, chega como notificação.
- Dinheiro da Família: só contas a pagar e metas, uma a uma. Não há acerto nem despesa dividida na Família. Todo adulto vê o que foi compartilhado, inclusive quem é Membro. Para mudar de Casal para Família, antes volte a "só sua".
- A criança não é responsável por tarefa nem entra no rodízio (RN-048 vale para adultos).
- Um adulto só participa de um Casal e de uma Família por vez.

## Pendências dos Avisos
- Push do cronômetro (RN-212): em produção, até 2026-12-15 não havia nenhum aparelho inscrito em push, então a entrega real (inclusive esta) nunca foi vista num celular. O agendador novo roda a cada 5 segundos (`aurevo-cronometros`) e só faz uma consulta quando nada venceu; o envio chega de 3 a 8 segundos depois do fim. O aviso do cronômetro ignora o silêncio de propósito. Se a Vercel demorar para acordar (função fria), o aviso atrasa.
- Um aviso pode atrasar cerca de 5 minutos. O horário é sempre o de Brasília.
- Novidades das outras pessoas chegam alguns minutos depois (de 3 a 8 sem outra novidade; até uns 20 se a pessoa não parar). Não avisam: exclusões, itens marcados nas listas, hábitos marcados, contas e reaberturas; isso aparece só no histórico. Ficam de fora as novidades com mais de 24 horas.
- Os nomes de itens e tarefas das outras pessoas aparecem na tela bloqueada.
- O resumo semanal não é refeito se for criado algo depois que ele saiu. Sem nada a contar, não é enviado.
- O histórico começa na publicação do Bloco 4: o que veio antes não aparece. Quem entra num espaço vê o histórico anterior, como vê os itens. A tela mostra os 300 registros mais recentes.
- No histórico, renomear não é registrado, e o nome antigo continua nos registros anteriores.
- Contas, tarefas e hábitos saem num resumo por dia e por tipo. O que for criado depois que o resumo do dia saiu não gera outro aviso naquele dia.
- O resumo das tarefas usa o horário escolhido em Avisos; uma tarefa com horário ganha também um lembrete nele. Não há aviso antecipado ("15 minutos antes"). Criada ou remarcada para um horário que passou há mais de uma hora, não avisa. Tarefa atrasada não avisa de novo.
- No silêncio, o lembrete com horário espera o silêncio terminar (até 12 horas).
- Cuidados de casa e pet são tarefas que se repetem (RN-047).
- "Convite recebido" (RN-110) não existe: o convite é um código sem destinatário. Quem convidou é avisado quando alguém aceita. "Valor recebido" vira o aviso de acerto do casal.
- O aviso mostra nomes de contas, tarefas, hábitos e crianças na tela bloqueada. Valores em reais só aparecem para quem ativar.
- No modo criança, os avisos daquele aparelho são desligados e voltam quando o adulto sai. O aparelho próprio da criança não recebe avisos.
- Se a sessão vencer sem "Sair da conta", o aparelho continua inscrito até desativar ou até outra conta entrar nele.
- No plano gratuito, o Supabase pode pausar um projeto pouco usado, e os avisos param junto.
- Falta testar a entrega em celular real: Android e iPhone (iOS 16.4 ou mais novo, com o app na Tela de Início). O teste automático usou o Edge no computador.
- Trocar o segredo de envio: atualizar a Vercel, o cofre do Supabase (`aurevo_dispatch_secret`) e o resumo em `app_secrets`. Trocar as chaves VAPID obriga todos os aparelhos a ativar de novo.

## Pendências do perfil, aparência e falhas
- A foto aparece para a própria pessoa e para a outra do Casal (RN-217, migração 74). Família e grupos continuam sem ver; precisa de decisão.
- Trocar e-mail e senha já é possível em Configurações → Segurança (conferido em 2026-12-16).
- Os dias ativos anteriores foram reconstruídos pelo que ainda existia; conclusões antigas de tarefas não entraram.
- A limpeza das falhas reduz o risco, mas não garante que nenhum texto passe numa mensagem de erro fora do padrão. Falhas na tela de entrar e no Modo Kids não são anotadas.
- Os ícones do app instalado, o protótipo e `tokens.json` ainda são do visual anterior.

## Pendências do rastreador de hábitos
- A meta é por quantidade num período. Não há meta por semana ou mês dentro dela, nem várias etapas.
- Se a mesma pessoa registrar o mesmo dia em dois aparelhos sem rede, vale o último envio; não soma os dois.
- Mudar o começo ou o fim recalcula o total; o que ficou fora do período continua guardado. Os totais das outras pessoas se ajustam na sincronização seguinte.
- Numa meta em conjunto, o que alguém fez antes de sair do espaço continua no total, como "ex-membro". Excluir a conta apaga as marcações da pessoa.
- Marcar uma meta como "Só você" tira dela o que as outras pessoas fizeram.
- O lembrete de uma meta só sai quando ela está atrás do ritmo e a pessoa ainda não registrou nada no dia.
- Hábito simples mostra até um ano de histórico, e não tem anotação.
- A previsão supõe o mesmo ritmo médio desde o começo; não dá mais peso às últimas semanas.
- "Repetir" cria a meta de quem tocou, com o mesmo nome, quantidade e imagem da galeria. Uma foto não é copiada.
- Excluir um hábito mantém a foto guardada até a pessoa excluir a conta. Trocar por uma ilustração apaga o arquivo.
- A foto de um hábito não aparece sem internet: no lugar, fica a ilustração.
- No armazenamento, as fotos contam no limite do plano do Supabase; cada uma tem no máximo 300 KB.

## Pendências técnicas
- Tarefas feitas: "Feitas hoje" mostra as concluídas hoje; os dias anteriores estão em "Feitas antes de hoje" em Tarefas (RN-219: 7 dias no aparelho, com reabrir; mais antigas só pelo servidor, só leitura e com internet). O "Desfazer" logo após concluir vale 10 segundos e só para a última ação.
- Treinos: um treino guardado sem séries aparece no histórico como "sem séries registradas"; dá para preencher as séries depois com "Editar treino" (RN-215).
- Receitas: "É uma receita" só vale na criação da lista; uma lista que já existe não vira receita. Passo a passo só em listas criadas, com no máximo 30 passos.
- Bloco E (importar extrato e Agenda) publicado em 2026-12-01. Importação (atualizada em 2026-12-16, RN-218): transferência e pagamento de fatura são reconhecidos só pelo texto da descrição (palavras como "entre contas", "pagamento de fatura") e vêm desmarcados; não há pareamento entre duas contas importadas. A parcela do cartão é identificada, mas cada linha entra como um lançamento comum (sem criar as parcelas futuras). O PDF só funciona se tiver texto selecionável e depende do layout "dia descrição valor"; PDF escaneado não é lido, e a leitura não foi testada com extratos reais de bancos. CSVs de bancos com formato muito diferente podem exigir ajuste das colunas; um OFX com várias contas é lido como se fosse uma só. O que parece já lançado é uma estimativa. Agenda: uma tarefa que se repete aparece só na próxima data; as contas a vencer só aparecem com internet e são as atrasadas e as dos próximos dias; não há visão de semana nem convite para outra pessoa, e o lembrete é o das tarefas com horário.
- Bloco D (primeiro acesso, busca e gráficos) publicado em 2026-12-01. A busca de tarefas só enxerga o que está no aparelho: as abertas e as feitas nos últimos 7 dias; uma tarefa antiga já concluída não aparece. A busca de lançamentos olha os 3000 mais recentes. A recepção precisa de internet para salvar a escolha. Os gráficos de gastos não incluem receitas nem o planejado, e o mês futuro só tem as parcelas já assumidas. Ainda não há gráficos em Hábitos além do que já existia, nem busca dentro de Hábitos e de Contas.
- Treinos: T1 a T4 publicadas em 2026-12-01 (exercícios e fichas, treinar, por tempo e evolução). Plano em [treinos.md](treinos.md).
- Evolução: só funciona com internet. Os recordes são os melhores registros, não uma estimativa de força. Um treino excluído sai dos gráficos e dos recordes, mas não desmarca o hábito. Se a pessoa escolher o hábito e treinar sem internet antes de o aparelho sincronizar, a marcação aparece só depois do envio.
- Exercícios (RN-214): a foto própria só aparece com internet (não é guardada no aparelho, de propósito: outra conta no mesmo aparelho não a veria). O envio redimensiona no navegador; a rota de envio não tem teste automático (precisa de Supabase de verdade), só a regra do banco e o formato. Cada pessoa tem uma foto por exercício; para uma foto da mesma pessoa em mais de um ângulo, hoje não há.
- Exercícios: as animações foram trocadas pelo desenho do corpo em relevo (RN-179). Os resumos dos exercícios são texto de orientação geral e não foram revisados por um profissional.
- Treinos por tempo: os sons e a vibração foram conferidos só pelo pedido que o app faz, nunca ouvidos num aparelho. Com a tela apagada, os avisos podem não tocar. Não há voz, nem contagem automática de rodadas ou distância (sem GPS e sem sensores). Os modelos não podem ser salvos com nome, e não dá para juntar séries e cronômetro no mesmo treino.
- Treinar: o alarme, a vibração, a tela acesa e o uso sem internet não foram testados em celular real. Com a tela apagada ou o app em segundo plano, o aviso do fim do descanso pode não tocar.
- Editar treino (RN-215): em dois aparelhos, vale a última edição que chega ao servidor. Um treino fora dos 10 mais recentes mostrados no aparelho não aparece para editar. As cargas e a evolução olham o treino editado; os recordes antigos já calculados fora do aparelho não são refeitos até a próxima leitura.
- Treinar: o treino em andamento não passa de um aparelho para outro e se perde se os dados do navegador forem apagados. Um treino terminado pode ser editado (RN-215), mas só nas séries e exercícios; o dia, a duração e o nome não mudam, e não dá para acrescentar um exercício novo. A tela mostra os últimos 10, e a carga da última vez olha os últimos 100.
- Treinar: dentro de um treino de séries, a série por tempo (como a prancha) continua sem cronômetro próprio.
- Treinos: Fichas e Exercícios não funcionam sem internet, e não há limite para a quantidade de fichas por pessoa. O catálogo de exercícios não foi revisado por um profissional.
- Treinos: um exercício próprio pode ser editado; o que já está nas fichas guarda o nome antigo.
- Configurações: o tema e o menu recolhido continuam valendo só para o aparelho. Os blocos de Hoje podem ser escondidos, mas a ordem deles não muda. Esconder o dinheiro tira da vista em Hoje, não protege os valores nas outras telas.
- Dinheiro livre até a próxima receita: o período curto deixa de fora o que vence depois dela, mesmo que a receita seja pequena. Receitas de outras pessoas e valores a receber não contam. Os orçamentos continuam sendo os do mês atual, ainda que o período passe para o mês seguinte.
- Cartões: o app não sabe quais parcelas foram pagas, só quais já entraram na fatura. Uma compra parcelada lançada antes de usar o app precisa ser registrada com a data original.
- "Cancelar" dentro de um formulário descarta sem perguntar, por ser uma escolha explícita. O voltar fechando modais foi testado no Edge do computador; falta conferir o gesto em Android e iPhone reais.
- A última conta usada fica só no aparelho. A sugestão de categoria usa os últimos 300 lançamentos com descrição da própria pessoa.
- Se a conexão cair depois de o banco gravar um lançamento e antes da resposta, tentar de novo no mesmo modal não duplica; fechar o modal e lançar outra vez pode duplicar.
- No Supabase (Authentication): cadastrar o Site URL e o redirecionamento de produção e a regra de senha.
- "Desfazer" fica na tela por 10 segundos e vale só para a última ação. Depois disso, tarefas, hábitos e itens de lista excluídos ficam 30 dias na lixeira (Configurações → Lixeira) e somem de vez. Excluir uma lista inteira continua só com confirmação.
- Sugestões de compra olham as 1000 últimas compras que a pessoa enxerga e guardam até 300 nomes. Não dá para apagar uma sugestão. A lista de desejos não sugere.
- Registrar a compra não liga o lançamento aos itens: desfazer "tirar da lista" não desfaz o gasto, que se desfaz em Dinheiro.
- A foto de um item que saiu da lista continua guardada até a pessoa excluir a conta, e não passa para a sugestão.
- Offline cobre Hoje, Listas e as missões do Modo Kids. Dinheiro e os demais fluxos de RN-102 continuam só com internet.
- Offline: no conflito vale a ação que chega por último ao servidor, mesmo que tenha sido feita antes. Rever antes de dados financeiros, que não podem sincronizar em silêncio.
- Offline: se a sessão vencer e outra conta entrar no mesmo aparelho, a fila da conta anterior é descartada.
- Offline: falta teste em celular real com o app instalado. Sem faixa de "Nova versão. Atualizar".
- Transformar os roteiros de ponta a ponta em testes Playwright no repositório, com um Supabase de teste.
- Validar o protótipo em dispositivos reais.
