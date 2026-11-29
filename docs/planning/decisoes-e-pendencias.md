# Decisões e pendências

## Decididas
- Reposicionamento para assistente de vida completo.
- Modelo Espaços + Itens; pessoal sempre privado por padrão.
- Marca: violeta + dourado, Manrope + Inter, sem gradientes, gasto comum nunca em vermelho.
- Web responsivo primeiro, depois PWA, depois mobile.
- Modo offline com fila própria sobre IndexedDB.
- Casal tem 2 pessoas; quem entra vê o que está compartilhado no espaço; excluir a conta mantém o compartilhado como "ex-membro" (2026-11-28).
- Numa lista compartilhada, qualquer um dos dois tira itens; tarefas seguem a RN-034.

## Pendências do Casal
- O compartilhamento continua item a item. No convite dá para escolher os totais por categoria ("Só o resumo") e o uso da renda na divisão (RN-023).
- "Só o resumo" mostra só o mês atual, por categoria; não há histórico nem outros tipos de resumo.
- Cada despesa guarda a divisão que valia quando foi marcada. Não há uma proporção diferente escolhida para uma despesa só. Na divisão pela renda, a média usada é a do momento em que a despesa é marcada.
- Registrar o acerto na conta é opcional e não comprova o pagamento. Um acerto só é desfeito se a outra pessoa não tiver o registro dela.
- Despesa já dividida em "Quem me deve" não entra no acerto.
- Conta da casa: só contas a pagar (não receitas). Quem paga é quem tem a conta pesando no dinheiro livre.
- Metas compartilhadas são só do Casal por enquanto (Família no bloco de Família). Cada pessoa retira apenas o que guardou; quem sai deixa de contar no total.
- Hábito compartilhado: cada pessoa tem a própria sequência.
- Não há notificações nem atualização em tempo real; com a tela aberta, a atualização leva até 30 segundos (Hoje e Listas).
- Quem entra num espaço vê o que já estava compartilhado nele (RN-024), inclusive o que veio de um par anterior.

## Em aberto (precisam de resposta do dono do produto)
1. Usuário âncora: indivíduo, casal ou família?
2. Vida inteira desde o dia 1 ou finanças + rotina primeiro?
3. Faixa etária do Modo Kids.
4. Preço por espaço ou por usuário?
5. Conexões exigem aprovação do dono?

## Pendências de Listas, tarefas e hábitos
- As três listas fixas (Mercado, Casa, Desejos) não podem ser renomeadas nem excluídas. Numa lista criada, os itens mudam de "quem vê" só junto com a lista, e só quando todos são de quem a criou. Itens não mudam de lista.
- Um item anotado por texto com vários produtos não é separado (RN-046), o que fica com o Assistente.
- Tarefa concluída não é editada (reabra antes). Editar vale para a vez atual e as seguintes; as anteriores ficam como estavam. Não dá para pular uma vez sem concluir.
- Em edições ao mesmo tempo, vale a que chega por último ao servidor.
- Quando alguém sai do espaço, sai das tarefas abertas em que era responsável e do rodízio.
- Cuidados de casa e pet (RN-047) são, por enquanto, tarefas que se repetem; os lembretes entram com os Avisos.
- A lista da Casa é só marcável, sem data. O que tem data ou repete é tarefa.

## Pendências do Dinheiro
- **RN-070 e RN-067 se contradizem.** Ao dividir um gasto, RN-070 diz que o dinheiro livre cai só pela minha parte; RN-067 diz que o valor a receber não entra no livre. Vale hoje a RN-067: o valor todo sai, e a parte do outro volta quando for recebida. Confirmar.
- Os campos antigos "reservado para metas" e "despesas previstas" saíram da tela: agora vêm das metas e dos orçamentos. As colunas continuam no banco, sem uso.
- Cartão: os juros são os que a pessoa informa (nada é calculado); a antecipação pega sempre as últimas parcelas; um cartão adicional não troca de cartão principal. Pagar a fatura abate primeiro o mais antigo.
- Estorno não vale em gasto dividido nem do casal. Compra com estorno só é desfeita depois de desfazer o estorno.
- Histórico de alterações: guarda os valores anteriores de lançamentos editados; aparece na tela de Lançamentos (até 200 por mês) e na exportação. Contas a pagar e metas não têm histórico.
- Em compra parcelada não mudam a data nem o cartão. Numa transferência de meta, só valor e data.
- "Posso comprar?": os próximos meses são uma estimativa (renda média, ou as receitas esperadas quando não há histórico) e não mostram o dinheiro livre futuro.
- Metas do casal ou da família entram nos blocos de Casal e Família.
- Alertas aparecem só no app (notificações no bloco de Avisos). "Gasto fora do comum" precisa de pelo menos 3 gastos anteriores na categoria.
- Fechamento: não há fila "Confirmar" (RN-054), que depende do Assistente.
- A margem de segurança usa a renda dos 3 meses completos anteriores.

## Pendências da Família e do Modo Kids
- **Faixa etária e revisão jurídica (LGPD):** o texto de consentimento foi escrito pela equipe de desenvolvimento e precisa de revisão antes de uso com crianças de outras famílias.
- O modo criança é uma trava de uso: outras abas já abertas antes de travar continuam com o conteúdo na tela. Feche-as antes de entregar o aparelho.
- Modo Kids só funciona com internet (RN-102 prevê marcar missão offline). Não há acesso da criança em outro aparelho, nem QR.
- Teto diário fixo em 30 pontos na tela (o banco aceita outro em `spaces.settings`). Missões não podem ser editadas.
- Sem aviso de missão aguardando aprovação fora da tela do Modo Kids.
- Família: sem trocar o papel de quem já entrou, sem transferir a posse manualmente, sem responsável por tarefa nem rodízio (RN-048), sem dinheiro da família.
- Um adulto só participa de um Casal e de uma Família por vez.

## Pendências técnicas
- No Supabase (Authentication): cadastrar o Site URL e o redirecionamento de produção e a regra de senha.
- Excluir tarefa pede confirmação, mas não tem desfazer na tela.
- Offline cobre Hoje e Listas. Dinheiro e os demais fluxos de RN-102 entram junto com as próprias telas.
- Offline: no conflito vale a ação que chega por último ao servidor, mesmo que tenha sido feita antes. Rever antes de dados financeiros, que não podem sincronizar em silêncio.
- Offline: se a sessão vencer e outra conta entrar no mesmo aparelho, a fila da conta anterior é descartada.
- Offline: falta teste em celular real com o app instalado. Sem faixa de "Nova versão. Atualizar".
- Transformar os roteiros de ponta a ponta em testes Playwright no repositório, com um Supabase de teste.
- Validar o protótipo em dispositivos reais.
