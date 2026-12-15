# Inventário de telas

Fonte: `Aurevo-Lab/lab.js` (82 telas em 10 capítulos) comparado com `apps/web/src/app` (78 `page.tsx`). **78 das 82 telas do Lab já têm rota no app com o mesmo caminho.** Só no Lab: `/diario`, `/devocional`, `/atlas` (telas novas, sem equivalente no app) e `/lab` (console de testes do protótipo, não é tela de produto). Só no app: nenhuma.

Colunas: **Shell** = onde a tela vive (com menu lateral, sem menu, pública); **Arquivo** = `page.tsx` atual.

## Meu dia

| # | Tela no Lab | Rota | Shell | Arquivo no app | Situação |
|---|---|---|---|---|---|
| 1 | Hoje | `/hoje` | (app) | `(app)/hoje/page.tsx` | existe; recompor |
| 2 | Tarefas | `/tarefas` | (app) | `(app)/tarefas/page.tsx` | existe; recompor |
| 3 | Rotinas | `/tarefas/rotinas` | (app) | `(app)/tarefas/rotinas/page.tsx` | existe; recompor |
| 4 | Agenda | `/agenda` | (app) | `(app)/agenda/page.tsx` | existe; recompor |
| 5 | Assinar calendário | `/agenda/assinar` | (app) | `(app)/agenda/assinar/page.tsx` | existe; recompor |
| 6 | Importar agenda | `/agenda/importar` | (app) | `(app)/agenda/importar/page.tsx` | existe; recompor |
| 7 | Listas | `/listas` | (app) | `(app)/listas/page.tsx` | existe; recompor |
| 8 | Compartilhar lista | `/listas/compartilhar` | (app) | `(app)/listas/compartilhar/page.tsx` | existe; recompor |
| 9 | Hábitos | `/habitos` | (app) | `(app)/habitos/page.tsx` | existe; recompor |
| 10 | Metas | `/metas` | (app) | `(app)/metas/page.tsx` | existe; recompor |
| 11 | Foco | `/foco` | (app) | `(app)/foco/page.tsx` | existe; recompor |
| 12 | Resumo | `/resumo` | (app) | `(app)/resumo/page.tsx` | existe; recompor |
| 13 | Revisão semanal | `/resumo/revisao` | (app) | `(app)/resumo/revisao/page.tsx` | existe; recompor |

## Finanças

| # | Tela no Lab | Rota | Shell | Arquivo no app | Situação |
|---|---|---|---|---|---|
| 14 | Dinheiro | `/dinheiro` | (app) | `(app)/dinheiro/page.tsx` | existe; recompor |
| 15 | Cartões | `/dinheiro/cartoes` | (app) | `(app)/dinheiro/cartoes/page.tsx` | existe; recompor |
| 16 | Lançamentos | `/dinheiro/lancamentos` | (app) | `(app)/dinheiro/lancamentos/page.tsx` | existe; recompor |
| 17 | Planejamento | `/dinheiro/planejamento` | (app) | `(app)/dinheiro/planejamento/page.tsx` | existe; recompor |
| 18 | Fechamento | `/dinheiro/fechamento` | (app) | `(app)/dinheiro/fechamento/page.tsx` | existe; recompor |
| 19 | Importar extrato | `/dinheiro/importar` | (app) | `(app)/dinheiro/importar/page.tsx` | existe; recompor |

## Treino e saúde

| # | Tela no Lab | Rota | Shell | Arquivo no app | Situação |
|---|---|---|---|---|---|
| 20 | Treinos | `/treinos` | (app) | `(app)/treinos/page.tsx` | existe; recompor |
| 21 | Programa | `/treinos/programa` | (app) | `(app)/treinos/programa/page.tsx` | existe; recompor |
| 22 | Biblioteca | `/treinos/exercicios` | (app) | `(app)/treinos/exercicios/page.tsx` | existe; recompor |
| 23 | Ficha A | `/treinos/fichas/a` | (app) | `(app)/treinos/fichas/[id]/page.tsx` | existe; recompor |
| 24 | Treinar | `/treinos/treinar` | (app) | `(app)/treinos/treinar/page.tsx` | existe; recompor |
| 25 | Evolução | `/treinos/evolucao` | (app) | `(app)/treinos/evolucao/page.tsx` | existe; recompor |
| 26 | Guardados | `/treinos/guardado` | (app) | `(app)/treinos/guardado/page.tsx` | existe; recompor |

## Vida pessoal

| # | Tela no Lab | Rota | Shell | Arquivo no app | Situação |
|---|---|---|---|---|---|
| 27 | Saúde | `/saude` | (app) | `(app)/saude/page.tsx` | existe; recompor |
| 28 | Casa e pets | `/casa` | (app) | `(app)/casa/page.tsx` | existe; recompor |
| 29 | Espaços | `/espacos` | (app) | `(app)/espacos/page.tsx` | existe; recompor |
| 30 | Casal | `/espacos/casal` | (app) | `(app)/espacos/casal/page.tsx` | existe; recompor |
| 31 | Atividade | `/espacos/atividade` | (app) | `(app)/espacos/atividade/page.tsx` | existe; recompor |
| 32 | Grupo de corrida | `/espacos/grupos/corrida` | (app) | `(app)/espacos/grupos/[id]/page.tsx` | existe; recompor |
| 33 | Responsáveis | `/espacos/familia/kids` | (app) | `(app)/espacos/familia/kids/page.tsx` | existe; recompor |
| 34 | Convite | `/convite/demo` | (app) | `(app)/convite/[code]/page.tsx` | existe; recompor |
| 35 | Modo criança | `/kids` | fora do shell | `kids/page.tsx` | existe; recompor |
| 36 | Parear | `/kids/parear` | fora do shell | `kids/parear/page.tsx` | existe; recompor |
| 37 | Lista recebida | `/l/demo` | fora do shell | `l/[token]/page.tsx` | existe; recompor |

## Ferramentas

| # | Tela no Lab | Rota | Shell | Arquivo no app | Situação |
|---|---|---|---|---|---|
| 38 | Perfil | `/perfil` | (app) | `(app)/perfil/page.tsx` | existe; recompor |
| 39 | Falhas pessoais | `/perfil/falhas` | (app) | `(app)/perfil/falhas/page.tsx` | existe; recompor |
| 40 | Assistente | `/assistente` | (app) | `(app)/assistente/page.tsx` | existe; recompor |
| 41 | Avisos | `/avisos` | (app) | `(app)/avisos/page.tsx` | existe; recompor |
| 42 | Buscar | `/busca` | (app) | `(app)/busca/page.tsx` | existe; recompor |
| 43 | Lançar | `/lancar` | (app) | `(app)/lancar/page.tsx` | existe; recompor |
| 44 | Sem conexão | `/offline` | fora do shell | `offline/page.tsx` | existe; recompor |

## Preferências

| # | Tela no Lab | Rota | Shell | Arquivo no app | Situação |
|---|---|---|---|---|---|
| 45 | Ajustes | `/configuracoes` | (app) | `(app)/configuracoes/page.tsx` | existe; recompor |
| 46 | Aparência | `/configuracoes/aparencia` | (app) | `(app)/configuracoes/aparencia/page.tsx` | existe; recompor |
| 47 | Conta e dados | `/configuracoes/conta` | (app) | `(app)/configuracoes/conta/page.tsx` | existe; recompor |
| 48 | Conexões de IA | `/configuracoes/conexoes-ia` | (app) | `(app)/configuracoes/conexoes-ia/page.tsx` | existe; recompor |
| 49 | Preferências de fé | `/configuracoes/devocional` | (app) | `(app)/configuracoes/devocional/page.tsx` | existe; recompor |
| 50 | Dinheiro livre | `/configuracoes/dinheiro` | (app) | `(app)/configuracoes/dinheiro/page.tsx` | existe; recompor |
| 51 | Personalizar Hoje | `/configuracoes/hoje` | (app) | `(app)/configuracoes/hoje/page.tsx` | existe; recompor |
| 52 | Lixeira | `/configuracoes/lixeira` | (app) | `(app)/configuracoes/lixeira/page.tsx` | existe; recompor |
| 53 | Novos itens | `/configuracoes/novos-itens` | (app) | `(app)/configuracoes/novos-itens/page.tsx` | existe; recompor |
| 54 | Períodos | `/configuracoes/periodos` | (app) | `(app)/configuracoes/periodos/page.tsx` | existe; recompor |
| 55 | Segurança | `/configuracoes/seguranca` | (app) | `(app)/configuracoes/seguranca/page.tsx` | existe; recompor |
| 56 | Expediente | `/configuracoes/trabalho` | (app) | `(app)/configuracoes/trabalho/page.tsx` | existe; recompor |

## Acesso

| # | Tela no Lab | Rota | Shell | Arquivo no app | Situação |
|---|---|---|---|---|---|
| 57 | Entrar | `/entrar` | (auth) | `(auth)/entrar/page.tsx` | existe; recompor |
| 58 | Cadastro | `/cadastrar` | (auth) | `(auth)/cadastrar/page.tsx` | existe; recompor |
| 59 | Confirmar e-mail | `/confirmar` | (auth) | `(auth)/confirmar/page.tsx` | existe; recompor |
| 60 | Recuperar senha | `/esqueci-senha` | (auth) | `(auth)/esqueci-senha/page.tsx` | existe; recompor |
| 61 | Redefinir senha | `/redefinir-senha` | (auth) | `(auth)/redefinir-senha/page.tsx` | existe; recompor |
| 62 | Verificação | `/verificar` | fora do shell | `verificar/page.tsx` | existe; recompor |

## Área pública

| # | Tela no Lab | Rota | Shell | Arquivo no app | Situação |
|---|---|---|---|---|---|
| 63 | Início | `/` | (public) | `(public)/page.tsx` | existe; recompor |
| 64 | Baixar aplicativo | `/baixar` | (public) | `(public)/baixar/page.tsx` | existe; recompor |
| 65 | Recursos | `/o-que-faz` | (public) | `(public)/o-que-faz/page.tsx` | existe; recompor |
| 66 | Detalhe do recurso | `/o-que-faz/tarefas` | (public) | `(public)/o-que-faz/[area]/page.tsx` | existe; recompor |
| 67 | Para quem | `/para-quem-e` | (public) | `(public)/para-quem-e/page.tsx` | existe; recompor |
| 68 | Perguntas | `/perguntas` | (public) | `(public)/perguntas/page.tsx` | existe; recompor |
| 69 | Planos | `/planos` | (public) | `(public)/planos/page.tsx` | existe; recompor |

## Administração

| # | Tela no Lab | Rota | Shell | Arquivo no app | Situação |
|---|---|---|---|---|---|
| 70 | Painel admin | `/admin` | admin (admin) | `admin/page.tsx` | existe; recompor |
| 71 | Administradores | `/admin/administradores` | admin (admin) | `admin/administradores/page.tsx` | existe; recompor |
| 72 | Assinaturas | `/admin/assinaturas` | admin (admin) | `admin/assinaturas/page.tsx` | existe; recompor |
| 73 | Contas | `/admin/contas` | admin (admin) | `admin/contas/page.tsx` | existe; recompor |
| 74 | Detalhes da conta | `/admin/contas/ana` | admin (admin) | `admin/contas/[id]/page.tsx` | existe; recompor |
| 75 | Falhas | `/admin/falhas` | admin (admin) | `admin/falhas/page.tsx` | existe; recompor |
| 76 | Planos admin | `/admin/planos` | admin (admin) | `admin/planos/page.tsx` | existe; recompor |
| 77 | Registro | `/admin/registro` | admin (admin) | `admin/registro/page.tsx` | existe; recompor |
| 78 | Relatórios | `/admin/relatorios` | admin (admin) | `admin/relatorios/page.tsx` | existe; recompor |

## Extras

| # | Tela no Lab | Rota | Shell | Arquivo no app | Situação |
|---|---|---|---|---|---|
| 79 | Diário | `/diario` | (app) | - | **nova** (sem equivalente no app) |
| 80 | Devocional | `/devocional` | (app) | - | **nova** (sem equivalente no app) |
| 81 | Atlas | `/atlas` | (app) | - | **nova** (sem equivalente no app) |
| 82 | Laboratório | `/lab` | (app) | - | só no Lab (console de testes; não migrar) |

Total no Lab: 82.
