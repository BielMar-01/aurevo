-- Aurevo: transformar uma lista criada em receita, e voltar (RN-209). Antes, "é uma receita" só podia
-- ser escolhido ao criar a lista (grant só de insert). Agora quem pode editar a lista também liga e
-- desliga. A regra de que só receita tem passos continua valendo (list_steps_are_valid): para voltar a
-- ser lista comum, quem pede precisa apagar os passos no mesmo comando.
grant update (recipe) on lists to authenticated;
