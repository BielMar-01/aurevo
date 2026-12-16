# Pendências e decisões

## Decisões (respondidas em 2026-12-15)

D1 trocar as fontes para as do Lab (Georgia nos títulos, Segoe UI no texto, com alternativas do sistema); D2 a D4 conforme a recomendação; D5 ambiente local sem tocar produção; D6 `Aurevo-Lab` versionado na branch, sem alterações. Abaixo, o texto original das decisões.

## Decisões originais

| # | Decisão | Opções | Recomendação |
|---|---|---|---|
| D1 | **Fonte.** O Lab usa Georgia (títulos) e Segoe UI (texto). Em 2026-12-15 você decidiu manter Newsreader e IBM Plex. | Manter / trocar para Georgia e fonte do sistema | Manter Newsreader e IBM Plex: Georgia varia entre aparelhos (no Android costuma cair em serifada genérica) e Segoe UI só existe no Windows. A hierarquia, o tamanho e o itálico azul do Lab são copiados. |
| D2 | **Menu recolhido no desktop.** No Lab recolher some o menu por inteiro; hoje há uma coluna estreita (76px) com ícones. | Some (Lab) / coluna de ícones | Coluna de ícones: mantém o acesso com um clique; o botão do cabeçalho continua recolhendo e a preferência é salva. |
| D3 | **Telas novas** Diário, Devocional e Atlas (só existem no Lab; pedem tabelas, regras e migrations). | Entram (R10) / só visual / ficam de fora | Entrar em R10, depois do resto; cada uma com RN, migration, RLS, testes e sua confirmação. Atlas pode ser a galeria de ilustrações que o app já tem (sem tabela). |
| D4 | **Itens fora do menu do Lab** (Buscar, Casa e pets, Perfil, Assistente, Resumo, Foco). | Só pelo Índice e cabeçalho / também no menu | Índice + cabeçalho (Buscar, Avisos, perfil) e grupo "Minha vida" com Casa e pets; Resumo e Foco ficam em Hoje e no Índice. Teste garante que nada fica inalcançável. |
| D5 | **Como ver as telas com dados.** | (a) modo demonstração local com os dados Ana/Bruno/Carla do Lab, sem tocar produção; (b) contas mock reais em produção (senhas em `docs/local/acessos-teste.md`), só leitura, com sua autorização por sessão | (a) para o dia a dia e (b) só para conferir fluxos reais, com você liberando. Não digito senhas de produção sem sua ordem. |
| D6 | **Pasta `Aurevo-Lab/`** (e `docs/design/Aurevo-Journal/`): hoje fora do Git. | Continuam fora do Git / commitar na branch como referência | Commitar `Aurevo-Lab` na branch (é referência oficial e 756 KB), sem alterar nada dentro; `Aurevo-Journal` fica como está. |

## Pendências herdadas

- **Migration 72** (editar treino) ainda não aplicada em produção; precisa da sua confirmação.
- Colar os 6 e-mails em `packages/db/supabase/templates/` no painel do Supabase (paleta nova).
- C4: trocar a senha do banco e a chave secreta que passaram pelo chat.
- Item C5 do roadmap (e2e com Supabase de teste) parcial.

## Decisões técnicas já tomadas

- Trabalho em `redesign/aurevo-lab`, sem push nem deploy. (Esta regra substitui o combinado anterior de dar push sem perguntar, enquanto durar a repaginação.)
- O app não importa nada do Lab em produção: o Lab só serve de gabarito.
- A pasta `Aurevo-Lab/android` (WebView de teste) não é usada; o app Android existente (TWA) segue.
- Os dados do Lab são fictícios: nunca entram no app real.
- Cores, raios e sombras do Lab já estão nos tokens (Journal 2.0); o trabalho novo é casca, composição, estados e telas novas.

## Achados da R0

- O modo demonstração só tem a tela Hoje com dados; Tarefas, Treinos e as demais mostram "aparecem aqui quando as contas estiverem ativadas". Ver as telas com dados exige um banco: **proposta** em vez de simular 25 telas: Supabase local em Docker (migrations reais + dados Ana/Bruno/Carla do Lab), sem tocar produção. O Docker está instalado mas parado, e a primeira subida baixa cerca de 2 GB de imagens. Aguardando seu OK.
- Em `e2e/` já existem 50 roteiros Playwright, `axe-core` e `run.sh` (banco de teste via `PGHOST`), reaproveitados na matriz de testes.

## Registro da R1

- D5 dispensada pelo usuário ("pode ir direto sem a r0"): sem banco local. Telas com dados ficam para conferência real (produção com liberação) na R11; até lá a verificação é de layout, rolagem lateral e erros de página.
- Fontes: Georgia e Segoe UI são do sistema (sem `next/font`); no Android/Mac caem em Noto Serif/Roboto/system-ui. Números da Georgia saem "antigos" (`1.400`), igual ao Lab.
- O menu lateral do app usa a serifada nos itens; o Lab usa a sem serifa. Ajusta na R2.
- E-mails regerados com as novas fontes: colar de novo os 6 modelos no painel do Supabase (pendência herdada).

## Registro da R2

- Ponto de virada do menu: 1000px (antes 640 e 1024). De 560 a 999px o tablet usa barra de baixo e o Índice; o menu lateral de 96px acabou.
- Menu lateral: 232px aberto, 76px recolhido (D2), preferência em `aurevo-menu`. Hábitos, Agenda e Listas têm lugar próprio; Buscar, Avisos, Tema e Perfil foram para o cabeçalho; Resumo, Foco, Assistente e o resto ficam no Índice (D4). `MobileBar` (faixa de atalhos) foi removida.
- O Índice não traz Administração nem as telas públicas/de acesso (admin tem layout próprio; as públicas não são de quem está conectado). Telas com parâmetro abrem pela tela-mãe. Diário, Devocional e Atlas entram na R10.
- Efeito da troca de fonte (R1): o título nível 1 em 42px estourava 7px a 320px; agora é fluido (`clamp`) e quebra palavras longas.
- Roteiros `e2e/*.mjs` ajustados ao menu novo (botão "Novo registro", Buscar no cabeçalho, menu de 232px, Listas/Agenda com item próprio). **Não rodei:** precisam do banco de teste. Rodar antes de qualquer merge.

## Registro da R4

- Hoje: o cartão Dinheiro livre saiu de dentro do painel de dinheiro e foi para o topo (`today-summary.tsx`, usa o mesmo `useMoneySummary`); o painel segue com alertas, orçamento e contas a vencer (`free={false}`). O cálculo (RN-068/069) abre num diálogo ("Ver o cálculo"); antes era um `<details>`. Os roteiros e2e de dinheiro que abrem esse `<details>` precisam ser ajustados quando rodarem.
- Abas de "Meu dia": Tarefas, Rotinas, Agenda, Listas, Foco, Resumo, Revisão semanal (o Lab não tem Listas nas abas; mantida para não tirar o acesso). A tela de Listas dizia "Tarefas" no título; corrigido.
- **Não feito, por depender de dados reais para validar** (o modo demonstração só mostra Hoje): trocar as linhas de `TaskRows`/`TodayHabits` por `Row` com ilustração e caixa quadrada; "Agenda" por dia ao lado de Prioridades em Hoje; "Lembrete para mim" e "Momento de pausa" (não existem no app; só entram se houver dado real). Ao tocar nas linhas, a lógica de fila offline, desfazer e edição precisa ser preservada: fazer com o banco de teste ligado.
- Cabeçalho: abaixo de 400px o caminho some para os 4 botões caberem.

## Registro da R5

- As abas ficam **antes** do título, como no Lab (`TaskTabs` em Meu dia, `ListTabs` em Listas). `current` é opcional: Hábitos e Metas mostram as abas sem nenhuma marcada, igual ao Lab.
- Título de Listas virou "Minhas *listas*": o nome acessível do `h1` agora é "Minhas listas"; roteiros e2e que procuram o título "Listas" precisam ajustar.
- Metas: o Lab mostra metas financeiras em cartões com ilustração e barra; o app tem "Metas de vida" com itens (outro modelo). Mantido o do app; os cartões só entram se você pedir (mudaria o modelo).
- Pendente com dados reais: galeria de capas de Listas (`Gallery`/`Tile`), linhas de produto com `Row`, Resumo em `StatGrid` + cartão marinho, Revisão semanal.

## Registro da R6 a R10 (feito a seu pedido, "sem os dados reais")

- **Padrão aplicado** nas telas de Finanças, Treinos, Espaços e Administração: abas do Lab em chips antes do título (`MoneyTabs`, `WorkoutTabs`, `SpaceTabs`), subtítulo em itálico sob o título e o resto da tela como estava. Nada de função, dado ou regra mudou.
- **Dinheiro:** a aba "Resumo" agora se chama "Dinheiro" (como no Lab) e ganhou "Importar extrato". As abas aparecem também no modo demonstração.
- **Treinos:** as 5 abas viraram chips; o desenho de músculo do app (`muscle-figure`) foi mantido, sem trazer os 20 esboços do Lab (comparar na R11 com dados).
- **Espaços:** abas Espaços, Atividade, Casal e Responsáveis. Roteiros e2e que buscam o link "Espaços" ou "Casal" podem achar dois (menu e aba): ajustar para `getByRole("navigation", { name: ... })`.
- **Configurações:** segue como lista com uma página por ajuste (o Lab usa abas; 12 abas ficam apertadas no celular). Decisão minha, reversível.
- **Administração:** só a barra de links virou chips; conferida no código (pede conta de administrador).
- **R10:** Diário, Devocional e Atlas existem. **Diário e Devocional dependem da migração 73 (`journal_entries`), que não foi aplicada em produção**; sem ela as duas telas abrem, mas gravar falha e a fila tenta de novo. Aplicar só com a sua confirmação, depois do push. As duas telas leem o texto do servidor (não abrem sem internet se não estiverem já abertas); o que se escreve fica como rascunho no aparelho e na fila. Para abrir offline, falta pô-las na lista de telas guardadas do `sw.js` e ler os textos do IndexedDB.
- **Não feito:** Leitura/Reflexão/Oração do Devocional do Lab (não há regra no app), "Momento de pausa" em Hoje, favoritos do Atlas na nuvem (ficam no aparelho), criar um registro a partir de um desenho do Atlas.
