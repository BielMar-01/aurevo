# Aurevo

Assistente virtual de vida completo: dinheiro, tarefas, rotina, hábitos, listas, casa, pets e família. Web responsivo primeiro, depois PWA e mobile.

Slogan: **Sua vida com mais clareza.**

Produção: https://aurevo-one-pied.vercel.app (cada push na `main` publica na Vercel).

## Estrutura
- `docs/product/` visão, escopo, espaços, convites, privacidade e Modo Kids
- `docs/design/` marca, tokens, PWA, logos e o protótipo (`mock/aurevo-mock.html`, abre direto no navegador)
- `docs/planning/` decisões tomadas e perguntas em aberto
- `docs/reference/` documento mestre original (base financeira, stack e fases)

## Como ver o protótipo
Abra `docs/design/mock/aurevo-mock.html`. Use a barra superior para alternar entre você e Mariana, tema, celular/desktop e ver um convite recebido.

## Desenvolvimento
Requisitos: Node 22 ou superior e pnpm 11.

```
pnpm install
pnpm dev      # http://localhost:3000
pnpm check    # lint, tipos, testes e build
```

| Pasta | Conteúdo |
| --- | --- |
| `apps/web` | Next.js: telas, login, PWA, Hoje (com uso offline), Dinheiro e Lançar |
| `packages/core` | Regras puras: dinheiro livre, datas, hábitos, fila offline, formatação e senha |
| `packages/db` | Migrações SQL com RLS e testes em Postgres embarcado (PGlite) |

Os testes do banco simulam o schema `auth` do Supabase.

Para aplicar migrações novas num projeto real: `pnpm dlx supabase db push --db-url "$DATABASE_URL" --workdir packages/db` (porta 5432 do pooler). Não edite uma migração já aplicada; crie outra.

**Migrações em produção pelo CI.** O workflow `.github/workflows/db-migrate.yml` roda quando um commit com migração nova chega ao `main`: faz um ensaio (`--dry-run`), espera a aprovação e aplica. Para ele funcionar, configure uma vez no GitHub (Settings):
1. *Environments → New environment* com o nome `production` e, em *Required reviewers*, você.
2. *Secrets and variables → Actions → New repository secret*: `DATABASE_URL` com a connection string do **session pooler** (porta 5432) do projeto Supabase da Aurevo.

Quando o aviso de aprovação chegar, aprove logo: o site novo já pode estar no ar lendo as colunas novas. Por isso, escreva as migrações compatíveis com o site anterior (acrescente antes, remova só num deploy seguinte). Não edite uma migração já aplicada.

### Modo offline
Hoje, Tarefas, Listas e Hábitos leem e gravam primeiro no aparelho (IndexedDB). Cada ação entra numa fila, enviada em ordem a `POST /api/sync`; reenviar não duplica. O service worker (`apps/web/public/sw.js`) só funciona no build de produção (`pnpm build` e `pnpm --filter @aurevo/web start`). Para mudar o formato dos caches ou do registro local, troque o nome ou a versão.

### Configurações e telas curtas
- **Configurações** (`/configuracoes`; no menu do computador, "Ajustes"): uma página curta para cada assunto: Tela Hoje, Aparência, Itens novos, Dinheiro (cálculo do dinheiro livre, alertas e categorias), Avisos, Perfil e Conta e dados (exportar, falhas e excluir a conta).
- **Tela Hoje:** os blocos escondidos ficam em `profiles.hidden_today` (valem em todos os aparelhos e sem internet). Com dinheiro e contas escondidos, Hoje nem busca `/api/money`. Aparecem até 3 contas e 2 alertas.
- **Linhas curtas:** tarefas e missões abrem um modal com os detalhes e as ações. As ações da Família sobre cada pessoa ficam nos detalhes dela.

### Criar e modais
- **"+":** cria tarefa, gasto, receita, item de lista, hábito ou ficha de treino de qualquer tela, com a opção mais provável em destaque. Tarefa, item e hábito funcionam sem internet; `/api/session` diz de quem é a sessão e, sem rede, vale o que está no aparelho.
- **Descarte:** X, Esc e voltar perguntam antes de jogar fora o que foi preenchido (`lib/modal-draft.ts`). O que salva na hora ou não salva nada leva `data-no-draft`.
- **Voltar:** cada modal aberto ocupa uma entrada do histórico no mesmo endereço (`lib/modal-history.ts`), então o voltar fecha só o modal do topo.
- **Lançamento rápido:** abre no valor, lembra a última conta usada no aparelho e sugere a categoria pela descrição (`packages/core/src/category-hint.ts`). A escolha da pessoa vale mais que a sugestão.

### Importar extrato e Agenda
- **Importar extrato** (`/dinheiro/importar`, link em Lançamentos): a pessoa escolhe a conta e um arquivo CSV ou OFX. O arquivo é lido no aparelho (`packages/core/src/statement.ts`); só o que for confirmado é enviado. Limites: 2 MB e 2000 linhas.
- **Leitura:** UTF-8 ou Windows-1252; CSV com separador `;`, `,` ou tab, aspas e texto antes dos títulos; as colunas são reconhecidas pelo nome e dá para ajustar à mão (data, descrição, valor ou saída e entrada). Valores como `R$ 1.234,56`, `1,234.56`, `(10,00)` e `10,00-`. OFX no formato antigo (sem fechar etiquetas) e em XML; o MEMO vale como descrição, junto do NAME quando são diferentes.
- **Sinais:** no cartão, se a maioria vem positiva, o app sugere inverter. Entradas num cartão vêm desmarcadas ("pagamento ou estorno").
- **Duplicados:** cada linha ganha um identificador fixo (SHA-256 da conta e da chave: o FITID do OFX ou dia, valor, descrição e ordem entre repetidos). `import_entries` chama `add_entry` por linha, e esse identificador faz importar o mesmo arquivo de novo não repetir nada. Antes disso, `/api/money/statement` diz o que já foi importado e o que já existe no período; o que parece já lançado à mão (mesmo dia e valor, descrição parecida) vem desmarcado. Data no futuro não entra.
- **Categoria:** sugerida pelo histórico (`suggestCategory`), senão "Outros", e dá para trocar linha a linha. Linhas com problema não impedem as outras; o lote é de até 200.
- **Agenda** (`/agenda`, aba de Tarefas; abre sem internet): um compromisso é uma tarefa com data e, se tiver, horário. Por isso o lembrete, a repetição e o compartilhamento são os de sempre. Mostra os próximos 30 dias, as atrasadas, o fim das metas e, com internet, as contas a vencer; e um mês em semanas de domingo a sábado, com o dia aberto e o botão de criar já no dia escolhido (`packages/core/src/agenda.ts`).

### Texto, convite e perguntas
- **Tamanho do texto** (Configurações → Aparência): Padrão, Grande (112,5%) e Muito grande (125%), por aparelho (`data-text` no `<html>`, como o tema). O corpo e os textos pequenos usam `rem` e acompanham a escala; os títulos grandes continuam em pixels.
- **Convite por WhatsApp:** o convite (Casal, Família e Grupo) ganhou o botão "Enviar pelo WhatsApp", que abre a conversa com uma mensagem curta e o link. Nada de dado pessoal na mensagem.
- **Capturas reais** da apresentação: `apps/web/public/capturas/*.jpg`, tiradas da conta de demonstração da Ana (dados fictícios) com um script local; aparecem no Início e em cada área. **Perguntas** (`/perguntas`): textos em `lib/marketing.ts`, com dados estruturados para os buscadores.

### Lembrete por hábito
- Cada hábito pode ter um horário ("Lembrar às"), guardado em `items.data.reminder` (só hábito, com checagem no banco). Com os avisos ligados, `enqueue_habit_times` cria um aviso por hábito e por dia, na janela de 1 hora do horário, só nos dias em que o hábito vale (dias da semana, meta de vezes por semana ou período de uma meta) e ainda sem marcação. Chega pelo mesmo caminho dos demais avisos (silêncio, tipo "hábitos" desligável). O resumo diário continua. Só quem criou o hábito recebe.

### Segurança da conta
- **Configurações → Segurança:** trocar a senha (pede a de agora), trocar o e-mail (link no endereço novo) e a **verificação em duas etapas** por aplicativo de códigos. Com ela ligada, o login e o proxy mandam para `/verificar` enquanto a sessão for só de senha; o painel de administração a **exige no banco** (`require_admin` só aceita `aal2`). Análise de limites e do que falta em `docs/tech/seguranca.md`; roteiro de backup em `docs/tech/backup-e-restauracao.md`.
- **Falhas do aplicativo para o administrador:** `/admin/falhas` (agrupadas, sem nome de ninguém).

### Administração (só leitura)
- **Papel:** a tabela `admins` (níveis `admin` e `owner`) só é lida pelas funções `is_admin`, `admin_overview`, `admin_accounts` e `admin_plans`; as tabelas `admins`, `plans`, `subscriptions` e `admin_log` ficam fechadas para todos. Quem não é administrador recebe "não encontrado" em `/admin`. O administrador vê só metadados (e-mail, nome, datas, plano), nunca conteúdo; cada consulta de contas fica em `admin_log`.
- **Telas:** `/admin` (visão geral), `/admin/contas` (busca e páginas) e `/admin/planos`; atalho em Configurações só para administradores. Ainda sem cobrança (veja `docs/product/administracao-e-assinaturas.md`).
- A conta de administrador foi criada direto no banco e o acesso está só em `docs/local/acessos-teste.md` (fora do Git).

### Área pública (apresentação)
- Páginas abertas a quem não tem conta: `/` (Início), `/o-que-faz` e uma por área (`/o-que-faz/tarefas`, `habitos`, `dinheiro`, `treinos`, `agenda`, `casal-e-familia`, `grupos`), `/para-quem-e` e `/planos` (esboço, sem preços). Todo o texto, em linguagem sem termos técnicos, está em `apps/web/src/lib/marketing.ts`; o mapa, o tom e as palavras a evitar, em `docs/product/area-publica.md`. Um teste (`publico.mjs`) falha se um termo técnico aparecer.
- O `sitemap.xml` e o `robots.txt` listam só essas páginas; o aplicativo continua fora das buscas.

### Períodos do dia
- **Opção:** Configurações → Períodos do dia. Padrão: "do jeito de sempre", sem mudar nada. Ligada, tarefas e hábitos se separam em Manhã (até 11h59), Tarde (12h às 17h59) e Noite (a partir das 18h), com "Sem período" por último, em Hoje, Tarefas e Hábitos. Vale em todos os aparelhos (`profiles.day_periods`) e também sem internet (vai para o aparelho junto com os dados).
- **Item:** o campo "Período do dia" só aparece com a opção ligada. A tarefa com horário cai sozinha no período certo quando nenhum é escolhido; o escolhido vale mais. O período fica em `items.data.period` (só tarefa e hábito, com checagem no banco) e passa pelas mesmas operações offline. Desligar a opção não apaga nada e a edição preserva o que já estava escolhido.
- **Código:** `packages/core/src/period.ts` (regras e agrupamento), `components/period-sections.tsx` (seções) e `lib/offline/use-day-periods.ts`.

### Primeiro acesso, busca e gráficos
- **Recepção:** quem chega vê uma vez a pergunta "o que você quer acompanhar?" (`WelcomeModal`). O que não for escolhido some de Hoje (`profiles.hidden_today`); fechar sem escolher deixa tudo à mostra. `profiles.welcomed_at` guarda que passou; quem já usava o app foi marcado como recebido pela migração, então não vê nada. A resposta também é gravada no aparelho na hora, para não voltar a perguntar se a pessoa recarregar antes da sincronização.
- **Primeiros passos:** um cartão em Hoje (`firstSteps`, em `packages/core/src/discover.ts`) com só os passos do que foi escolhido. Cada um se marca sozinho pelo que já existe no aparelho; "Dispensar" grava `profiles.checklist_hidden`. Some quando tudo está feito.
- **Busca geral** (`/busca`, abre sem internet): procura nas tarefas, hábitos, itens e listas, fichas e exercícios de treino e nos últimos treinos, tudo do aparelho (`searchLocal`). Os lançamentos vêm de `/api/search`, só com internet: lê os 3000 mais recentes e mostra 30. Começa com 2 letras, ignora acento e maiúscula, e todas as palavras precisam aparecer. O atalho fica no cabeçalho de Hoje e, no computador, no menu.
- **Filtros:** Tarefas (texto e situação; "feitas" são as de hoje, porque a tela só guarda essas), cada lista (texto, com mais de 3 itens; os totais e "Limpar marcados" continuam da lista toda) e Lançamentos (texto, tipo, categoria e conta, pelo endereço, e continuam ao trocar de mês).
- **Gráficos de gastos** (topo de Lançamentos): gastos por categoria do mês (6 maiores e "Outras", com a parte de cada uma) e gastos dos últimos 6 meses. Usam a mesma conta do resumo do mês (`monthSummary`: estorno abate, parte dividida não entra). Não mostram receitas. Os gráficos de barras (`components/bar-chart.tsx`) têm uma série só, eixo no zero, valor ao tocar e tabela.

### Treinos
Exercícios, fichas, treinar, treinos por tempo e evolução ([plano](docs/planning/treinos.md)).
- **Exercícios:** o catálogo fica em `packages/core/src/workout.ts`, com busca e filtros por músculo e modalidade. Os exercícios criados pela pessoa (`custom_exercises`) são só dela.
- **Fichas:** `workout_plans` guarda os exercícios em JSON, com o nome junto, para quem recebe a ficha ler até um exercício próprio. As mesmas regras estão no app (`sheetEntrySchema`) e no banco (`workout_entries_ok`). A coluna `version` impede que dois aparelhos se sobrescrevam.
- **Compartilhar:** a ficha nasce "Só você". No Casal ou na Família, os outros veem e copiam; só quem criou muda. Se a pessoa sai ou o espaço acaba, a ficha volta para ela.
- **Animações:** `packages/core/src/exercise-figure.ts` calcula a figura, com comprimentos fixos; `components/exercise-figure.tsx` desenha. São 16 de 71 exercícios, de lado, deitados, com banco ou cabo, e três de frente (a figura espelhada, com os ângulos medidos para fora). São ilustrações sem revisão profissional. Quem pede menos movimento no aparelho começa com a figura parada.
- **Treinar** (`/treinos/treinar`) funciona sem internet. As fichas, os exercícios próprios, a carga da última vez e os últimos 10 treinos vão para o aparelho junto com os dados de Hoje. Sem rede, as outras telas de Treinos levam para ela.
- **Em andamento:** fica só no aparelho (`workout` no IndexedDB) e é gravado a cada toque. Os tempos saem da hora do relógio (`packages/core/src/workout-session.ts`), então continuam certos com a tela apagada ou o app fechado. Sair da conta pergunta antes de perdê-lo.
- **Terminado:** só o que foi marcado entra na fila como `logWorkout` e vai para `workout_logs`, que é só de quem treinou, mesmo com a ficha compartilhada.
- **Carga:** vem do último treino com o exercício, série por série. Mudar a carga de uma série muda as seguintes que ainda não foram feitas e eram iguais; repetições e tempo valem só para a própria série.
- **Descanso:** ao acabar com o app na tela, toca um som (dá para desligar) e vibra onde o aparelho permite. Durante o treino o app pede para a tela continuar acesa.
- **Por tempo:** intervalado, rounds, tiros, contínuo, EMOM, AMRAP e por tempo. Cada modelo vira uma lista de fases (`packages/core/src/workout-timer.ts`) e a fase atual sai da hora do relógio. Há um som para cada aviso (troca de fase, 3 segundos finais, fim do round e fim). Aviso atrasado em mais de 3 segundos não toca.
- **Pular** só existe no preparo, no aquecimento, nas pausas e na volta à calma. O esforço com tempo não se pula, para não contar como feito o que não foi; para parar antes há "Encerrar treino", que guarda o que foi feito e marca que não foi até o fim.
- O registro por tempo fica em `workout_logs.timer` (modelo e resultado), sem exercícios. As regras do app (`timerRecordSchema`) e do banco (`workout_timer_ok`) são comparadas num teste. Os últimos valores usados em cada modelo ficam só no aparelho. Só um treino por vez, de séries ou por tempo.
- **Evolução** (`/treinos/evolucao`, precisa de internet): treinos, tempo e volume por semana (as semanas começam na segunda), recordes por exercício, recordes por tempo e o histórico por mês. Os cálculos são puros e testados em `packages/core/src/workout-stats.ts`.
- **Recordes:** o exercício acompanha a maior carga; se nunca houve carga, as repetições; se nem isso, o tempo. Só se compara o que é comparável: o mesmo tiro, o mesmo AMRAP (tempo e tarefa anotada) e o mesmo Por tempo (tarefa anotada, feito até o fim, sem bater no limite). O ritmo só vale de 1 km em diante.
- **Hábito:** a pessoa pode ligar um hábito aos treinos (`profiles.workout_habit_id`). Guardar um treino marca o hábito no dia do treino, no banco (`mark_workout_habit`) e, sem esperar o envio, no aparelho. Um dia já marcado não muda, excluir um treino não desmarca, e um hábito compartilhado mostra a marcação, não o treino. Se o hábito não puder ser marcado, o treino é guardado do mesmo jeito.
- **Resumo da semana:** conta os treinos e os minutos dos últimos 7 dias (`workouts.week`, que também sai da fila).
- Fichas e Exercícios precisam de internet. O "+" cria a ficha de qualquer tela.

### Perfil, aparência e registro de falhas
- **Aparência:** tema (claro por padrão) e menu lateral recolhido ficam no aparelho (`apps/web/src/lib/appearance.ts`), aplicados por um script no `<head>`. **Animações** (Automático, Ligadas, Reduzidas) segue o mesmo caminho (`data-motion` no `<html>`): Automático obedece o pedido de menos movimento do aparelho; Ligadas o ignora; Reduzidas desliga tudo. As animações são só CSS (`globals.css`): entrada de tela (`template.tsx`), janelas que sobem, linhas e cartões em sequência (`.stagger`), barras que crescem (`.bar-x`, `.bar-y`), aviso que desliza, marcação que pula e, na apresentação, entrada ao rolar (`.reveal`).
- **Foto:** o aparelho recorta e reduz para 512 px antes de enviar, o que também tira os dados escondidos da imagem. Fica no bucket privado `avatars`, na pasta da pessoa; só ela acessa, por `/api/profile/photo`. Excluir a conta apaga a foto.
- **Dias ativos:** `activity_days`, preenchida por gatilhos quando a pessoa cria, conclui, marca ou lança algo. Entrar na conta não conta.
- **Falhas:** o app manda a `/api/errors` o erro, a tela e a hora, depois de retirar textos entre aspas, e-mails, códigos e números. `log_error` limita a 20 por hora e apaga o que passa de 30 dias. Cada pessoa vê as suas em `/perfil/falhas`; quem tem `profiles.is_admin` (marcado só direto no banco) vê todas. Erros do servidor completos ficam nos registros da Vercel.

### Dinheiro completo
- **Telas:** Resumo, Lançamentos (por mês, com parcelas futuras), Planejamento e Fechamento.
- **Cartão:** com o dia de fechamento, mostra fatura fechada, aberta e parcelas seguintes (`packages/core/src/cards.ts`). No dinheiro livre pesa só o que cai até o fim do mês.
- **Parcelas:** `add_installments` cria uma por mês e mantém o resto na primeira; desfazer uma desfaz a compra.
- **Metas:** o aporte é uma transferência real para uma Poupança (`contribute_goal`). O reservado é o aporte planejado ainda não feito no mês.
- **Despesas previstas:** orçamento por categoria, consumido pelos gastos do mês, sem contar pagamento de contas.
- **Alertas:** calculados em `packages/core/src/alerts.ts`; cada tipo pode ser desligado.
- **Exportação:** `/api/export` (JSON de tudo o que é da pessoa) e `?formato=csv` (lançamentos).

### Família e Modo Kids
- **Família:** sem limite de adultos; papéis Dono, Responsável e Membro. Só o Dono convida Responsável, troca papéis, passa a posse e remove adultos. Contas a pagar e metas podem ser compartilhadas com a Família, sem acerto.
- **Modo Kids:** missões, pontos e trocas só são gravados por funções do banco. A criança é um perfil sem conta, criado com consentimento, e só o nome é guardado.
- **Tela da criança (`/kids`):** o HTML não leva dados. Eles vêm de `/api/kids` e ficam no aparelho (`localStorage`, `lib/offline/kids-store.ts`), com uma fila para o que for marcado sem internet (até 7 dias).
- **Modo criança no aparelho do responsável:** roda na sessão dele. Um cookie trava o aparelho: o proxy redireciona qualquer outra página e `apiSession` responde 403. Ao entrar, as telas offline são apagadas e as outras abas recarregam. Sai com o PIN (5 erros bloqueiam por 15 min) ou com a senha da conta, com internet. **É uma trava de uso para a criança, não uma barreira contra um adulto com acesso técnico ao aparelho.**
- **Aparelho da criança (`/kids/parear`):** sem conta. O responsável gera um código de uso único (10 min); o aparelho recebe um segredo em cookie `httpOnly`, e o banco guarda só o resumo (SHA-256). As únicas funções abertas a `anon` para isso são `pair_kids_device`, `kids_device_state`, `kids_device_submit` e `kids_device_disconnect`, que só alcançam os dados daquela criança. O responsável desliga quando quiser.

### Grupos
- **O que é:** um espaço de até 20 pessoas (amigos, turma de treino, clube de leitura) para acompanhar avanços uns dos outros. Vive em Espaços, ao lado de Casal e Família; a pessoa pode estar em vários grupos e também no Casal e na Família.
- **Entrada:** só o Dono (quem criou) convida, por código `AUR-…`, link ou QR, com validade de 7 dias, uso único e cancelamento. O Dono tira pessoas; se ele sai, quem está há mais tempo assume; o último a sair apaga o grupo. Cada pessoa cria até 10 grupos.
- **Privacidade:** ao entrar, a pessoa não mostra nada. Ela marca, hábito por hábito (até 20), o que o grupo vê: dias marcados, sequência e progresso da meta. Nos treinos, só o dia, o tempo e o número de séries; nunca carga, repetições, nomes de exercício nem fichas. Quem sai (ou é tirado) leva as escolhas embora; ao voltar, começa sem compartilhar nada.
- **Como é garantido:** o grupo lê tudo por `group_feed` (banco, `security definer`), que devolve só esses campos e só para membros; as tabelas de hábitos, marcas e treinos seguem fechadas pela RLS. A escolha de hábitos fica em `group_habits` e a dos treinos em `space_shares` (chave `workouts`). Em `packages/core/src/group.ts`, o resumo vira sequências, totais da semana e progresso.

### Avisos (Web Push)
- **Quem decide é o banco:** `enqueue_reminders` monta os resumos do dia e gatilhos criam os avisos de missão, convite aceito e acerto. Preferências, silêncio e privacidade são conferidos lá.
- **Horário da tarefa:** `items.data.time` (`HH:MM`), com `due_at` nesse horário. `enqueue_task_times` cria um aviso por tarefa e instante; adiada, concluída ou excluída antes da entrega, ele não sai.
- **Novidades das outras pessoas:** `enqueue_activity` lê o histórico e junta, por autor e espaço, depois de 3 minutos sem novidade (ou 15 minutos após a primeira). No silêncio, nada entra na fila: sai junto quando ele termina. O que foi desfeito, comprado ou excluído antes disso não avisa.
- **Resumo da semana:** o aviso é montado por `enqueue_weekly`; a tela `/resumo` calcula no aparelho (`packages/core/src/week.ts`) e abre sem internet.
- **Histórico:** `activity_log`, gravado só por gatilhos e apenas para o que é compartilhado. A RLS entrega a quem está no espaço; um item que deixa de ser compartilhado sai dele. Guarda 90 dias. Tela `/espacos/atividade`.
- **Agendador:** `pg_cron` chama `dispatch_tick` a cada 5 minutos, que só aciona o app quando há o que enviar (`pg_net`).
- **Entrega:** `POST /api/notifications/dispatch` exige o cabeçalho com o segredo de envio, pega a fila com `claim_notifications`, envia com `web-push` e confirma com `finish_notifications`. A chave de serviço do Supabase não é usada.
- **Segredos:** `VAPID_PRIVATE_KEY` e `NOTIFICATIONS_DISPATCH_SECRET` ficam na Vercel. O Supabase guarda o segredo no cofre e, no banco, só o resumo (SHA-256). `NEXT_PUBLIC_VAPID_PUBLIC_KEY` é pública e entra no build.
- **Endereços:** só os serviços de push dos navegadores são aceitos, no banco e no servidor.
- Sem as três variáveis, o resto do app funciona e a tela de Avisos informa que falta configurar.

### Casal e exclusão de conta
- **Convite:** código aleatório, vale 7 dias, uso único e um aberto por vez. Quem chega pelo link sem sessão tem o código guardado num cookie até entrar. Espaço e convite só são criados por função no banco.
- **Compartilhamento:** o que é "Só você" fica no espaço Pessoal; o compartilhado fica no espaço do Casal. A troca é a função `move_item`. Os dois marcam e editam; item de lista qualquer um tira; tarefa só quem criou ou o Dono. Funciona offline pela mesma fila. Com a tela aberta, o app busca novidades a cada 30 segundos.
- **Acerto:** a despesa continua privada em `transactions`. A outra pessoa só recebe dados pelas funções `couple_expenses` e `couple_balances` (nunca a conta usada). Conta apenas o que o par atual lançou depois de formado. "Marcar como acertado" só registra.
- **Exclusão de conta:** `delete_my_account` apaga o que é pessoal, inclusive lançamentos marcados como do casal, e mantém tarefas e listas compartilhadas sem autor ("ex-membro").

### Listas e tarefas
- **Telas:** `/tarefas`, com a aba Listas (`/listas`), e `/habitos`. Hoje é o resumo do dia. As quatro são guardadas no aparelho.
- **Onde nasce o que é novo:** `profiles.default_share` guarda a escolha, e `defaultSpace` (`packages/core/src/sync.ts`) decide. Quem saiu do espaço escolhido volta para "Só você".
- **Rastreador de hábitos:** a meta fica em `items.data.tracker` e a quantidade de cada dia em `habit_checks.amount`, gravada por `set_habit_amount` (define o valor, então reenviar não soma de novo; entre dois aparelhos, vale o último envio). O ritmo está em `trackerProgress` e em `habit_tracker_behind`, com teste que compara os dois.
- **Visão do ano:** `/habitos#meta-<id>`, calculada no aparelho (`packages/core/src/tracker-year.ts`), então abre sem internet. A previsão só aparece depois de uma semana com algo feito.
- **Anotações:** `habit_notes`, à parte das marcações para a RLS entregar só a quem escreveu.
- **Imagens:** `items.data.image` guarda `art:nome` (galeria em `apps/web/src/components/art.tsx`) ou `photo:caminho`. Sem escolha, o app sugere pelo nome (`suggestArt`). Fotos ficam no bucket privado `habit-photos`, na pasta `dono/item/`; a regra do armazenamento só entrega a quem enxerga um item do dono que usa aquele arquivo. Só quem criou põe ou tira a foto.
- **Cartões:** `/dinheiro/cartoes`. As compras parceladas são agrupadas em `packages/core/src/credit.ts`, lendo todas as parcelas, sem corte de data (`lib/server/credit.ts`).
- **Período do dinheiro livre:** `freeMoneyHorizon` (`packages/core/src/overview.ts`), com a escolha em `money_settings.free_horizon`.
- **Linhas do Dinheiro:** `components/detail-row.tsx`; a linha abre os detalhes e as ações num modal.
- **Inclusão e edição em modal:** `components/modal.tsx` usa `<dialog>`. `ModalButton` abre um formulário, e o `ActionForm` que estiver dentro fecha o modal ao salvar e confirma num aviso. Cada abertura gera um id de operação novo. O lançamento (`+`) é global (`lib/entry-modal.ts`, `/api/money/entry`) e abre por cima de qualquer tela; `/lancar` só o abre sobre o Dinheiro.
- **Adiar e desfazer:** operações `setDue` e `restore` na fila offline. Uma exclusão desfeita antes de subir se anula no aparelho.
- **Compras:** `/api/today` manda o que já foi marcado, inclusive o que saiu da lista, resumido por nome (`packages/core/src/shopping.ts`). O total vai para Dinheiro pela mesma ação de um lançamento comum, só com internet. Itens de lista usam a galeria de compras ou uma foto, no mesmo bucket `habit-photos`.
- **Listas:** Mercado, Casa e Desejos, com preço estimado no Mercado e nos Desejos. Usam a mesma fila offline.
- **Tarefas que se repetem:** todo dia, semana ou mês. Concluir e reabrir passam pela função `set_item_done`, que cria ou remove a próxima na mesma transação. O id da próxima nasce no aparelho, para dar para concluir várias seguidas sem rede. Repetições perdidas não se acumulam. A regra de datas está em `nextTaskDay` e em `next_task_due`, com teste que compara as duas.

### Dinheiro
Funciona só com internet. Saldos vêm das movimentações (view `account_balances`). Lançamentos não são gravados direto na tabela: passam pelas funções `add_entry`, `add_transfer`, `pay_bill`, `settle_receivable` e `delete_transaction`, que mantêm os registros ligados coerentes.

- **Contas mensais:** pagar cria a do mês seguinte; desfazer o pagamento remove a que foi criada, se ninguém mexeu nela; excluir a conta em aberto encerra a repetição. Enquanto a seguinte não existe, o dinheiro livre conta todos os vencimentos até o fim do mês. A regra de datas está em `packages/core/src/recurrence.ts` e na função `next_monthly_due`, com teste que compara as duas.
- **Posso comprar?:** calculado no aparelho, sem gravar nada.
- **Em Hoje:** o dinheiro livre e as contas atrasadas ou dos próximos 7 dias vêm de `/api/money`. Não são guardados no aparelho: sem internet, a tela mostra um aviso no lugar.

O padrão de commits está em [CONTRIBUTING.md](CONTRIBUTING.md).

### Windows com Controle de Aplicativo Inteligente
Se `pnpm check` falhar com `spawn UNKNOWN`, o Windows pode ter bloqueado o `turbo.exe`, que não é assinado. As mesmas tarefas rodam sem o Turbo: `pnpm -r --workspace-concurrency=1 run lint`, depois `typecheck`, `test` e `build` no lugar de `lint`.

## Deploy na Vercel
1. Importe o repositório e defina **Root Directory** como `apps/web`.
2. Sem variáveis de ambiente, o deploy roda em **modo demonstração** (dados de exemplo, nada é salvo).

## Ativar contas (Supabase)
1. Crie um projeto no Supabase.
2. Aplique, em ordem, os arquivos de `packages/db/supabase/migrations/`.
3. Cadastre na Vercel as variáveis de [apps/web/.env.example](apps/web/.env.example) e refaça o deploy.
4. Em **Authentication > URL Configuration**, informe o endereço do site e libere `https://SEU-DOMINIO/auth/callback`.
5. Em **Authentication > Providers > Email**, exija senha de 8 caracteres com minúscula, maiúscula, número e símbolo. A validação do app não cobre chamadas feitas direto à API.
