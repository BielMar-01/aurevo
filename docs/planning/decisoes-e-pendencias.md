# Decisões e pendências

## Decididas
- Reposicionamento para assistente de vida completo.
- Modelo Espaços + Itens; pessoal sempre privado por padrão.
- Marca: violeta + dourado, Manrope + Inter, sem gradientes, gasto comum nunca em vermelho.
- Web responsivo primeiro, depois PWA, depois mobile.
- Modo offline com fila própria sobre IndexedDB.

## Em aberto (precisam de resposta do dono do produto)
1. Usuário âncora: indivíduo, casal ou família?
2. Vida inteira desde o dia 1 ou finanças + rotina primeiro?
3. Faixa etária do Modo Kids.
4. Preço por espaço ou por usuário?
5. Casal é sempre 2 pessoas?
6. Quem entra num espaço vê o histórico anterior?
7. Conexões exigem aprovação do dono?

## Pendências do Dinheiro
- **RN-070 e RN-067 se contradizem.** Ao dividir um gasto, RN-070 diz que o dinheiro livre cai só pela minha parte; RN-067 diz que o valor a receber não entra no livre. Vale hoje a RN-067: o valor todo sai, e a parte do outro volta quando for recebida. Confirmar.
- "Reservado para metas" e "despesas previstas" são digitados à mão; um gasto lançado não consome a previsão (RN-064 e RN-065).
- A fatura é tudo o que se deve no cartão: não há fechamento, vencimento nem parcelamento (RN-055).
- Não dá para editar lançamento ou conta; desfaça e lance de novo. Conta com histórico não pode ser excluída nem arquivada.
- Contas a pagar repetem só todo mês: não há semanal, anual, data final, pausa nem receita recorrente. Dá para alterar o valor, mas não o vencimento; para pular um mês, é preciso excluir e cadastrar de novo.
- "Posso comprar?" olha só o mês atual: não prevê as parcelas nos meses seguintes nem considera juros.
- Sem categorias editáveis (RN-052) e filtro por mês.

## Pendências técnicas
- No Supabase (Authentication): cadastrar o Site URL e o redirecionamento de produção e a regra de senha.
- Exclusão de conta ainda não funciona: `spaces.owner_id` e as demais referências a `profiles` não têm cascata. Depende de RN-003.
- Excluir tarefa não tem confirmação nem desfazer na tela.
- Offline cobre só a tela Hoje. Dinheiro e os demais fluxos de RN-102 entram junto com as próprias telas.
- Offline: no conflito vale a ação que chega por último ao servidor, mesmo que tenha sido feita antes. Rever antes de dados financeiros, que não podem sincronizar em silêncio.
- Offline: se a sessão vencer e outra conta entrar no mesmo aparelho, a fila da conta anterior é descartada.
- Offline: falta teste em celular real com o app instalado. Sem faixa de "Nova versão. Atualizar".
- Transformar os roteiros de ponta a ponta em testes Playwright no repositório, com um Supabase de teste.
- Hábitos têm só frequência diária (RN-041 prevê meta de frequência).
- Validar o protótipo em dispositivos reais.
