/**
 * O que a área pública diz do Aurevo. Todo o texto vive aqui, em linguagem de gente: nada de
 * termo técnico. O guia de tom e a lista de palavras a evitar estão em docs/product/area-publica.md.
 */

export interface Area {
  slug: string;
  name: string;
  /** Uma frase para o cartão. */
  short: string;
  /** O título da página. */
  headline: string;
  intro: string;
  points: { title: string; text: string }[];
  /** Uma cena do dia a dia, para a pessoa se ver nela. */
  scene: string;
  /** Para quem mais faz sentido. */
  audiences: string[];
}

/** Capturas reais das telas, tiradas de uma conta de demonstração (dados fictícios). */
export interface Shot {
  src: string;
  alt: string;
  width: number;
  height: number;
}
export const SHOTS: Record<string, Shot> = {
  hoje: { src: "/capturas/hoje.jpg", alt: "Tela Hoje do Aurevo: as tarefas do dia, os hábitos e o dinheiro livre.", width: 780, height: 1560 },
  tarefas: { src: "/capturas/tarefas.jpg", alt: "Tela de Tarefas do Aurevo, com a lista do dia e o botão de nova tarefa.", width: 780, height: 1560 },
  habitos: { src: "/capturas/habitos.jpg", alt: "Tela de Hábitos e metas do Aurevo, com a sequência e o progresso de cada meta.", width: 780, height: 1560 },
  dinheiro: { src: "/capturas/dinheiro.jpg", alt: "Tela de Dinheiro do Aurevo, mostrando quanto está realmente livre depois das contas.", width: 780, height: 1560 },
  treinos: { src: "/capturas/treinos.jpg", alt: "Tela de Treinos do Aurevo, com as fichas prontas para começar.", width: 780, height: 880 },
  agenda: { src: "/capturas/agenda.jpg", alt: "Tela de Agenda do Aurevo, com os compromissos e prazos dos próximos dias.", width: 780, height: 1560 },
  "casal-e-familia": { src: "/capturas/casal-e-familia.jpg", alt: "Tela de Espaços do Aurevo, com o Casal, a Família e os grupos.", width: 780, height: 1560 },
  grupos: { src: "/capturas/grupo.jpg", alt: "Tela de um grupo no Aurevo, com a sequência e as metas de cada pessoa.", width: 780, height: 1560 },
};

export const AREAS: Area[] = [
  {
    slug: "tarefas",
    name: "Tarefas e listas",
    short: "O dia a dia em ordem: tarefas, lembretes e listas de compras.",
    headline: "Tudo o que você precisa fazer, no lugar certo",
    intro:
      "Anote o que precisa ser feito, escolha o dia e a hora, e receba um lembrete quando chegar a vez. As listas de compras e as suas próprias listas ficam ao lado.",
    points: [
      { title: "Data, hora e repetição", text: "Uma tarefa pode se repetir todo dia, toda semana ou todo mês, nos dias que você escolher." },
      { title: "Lembretes na hora certa", text: "Com os avisos ligados, o celular lembra de cada tarefa no horário que você marcou, mesmo com o aplicativo fechado." },
      { title: "Listas de compras e outras listas", text: "Mercado, casa e desejos já vêm prontos. Crie as suas, com quantidade e preço estimado." },
      { title: "Manhã, tarde e noite", text: "Se preferir, separe o que vai fazer pelo período do dia. Se não, tudo continua numa lista só." },
      { title: "Quem faz o quê", text: "Numa tarefa compartilhada, diga de quem é a vez e faça um rodízio entre as pessoas." },
    ],
    scene: "Sexta à noite: você anota o mercado do sábado, e a lista já tem o que vocês costumam comprar.",
    audiences: ["organizar", "casais", "familias"],
  },
  {
    slug: "habitos",
    name: "Hábitos e metas",
    short: "Marque o dia, acompanhe a sequência e chegue às suas metas.",
    headline: "Pequenos hábitos, grandes resultados",
    intro:
      "Escolha o que quer fazer com frequência e marque cada dia. Ou crie uma meta com quantidade e prazo, como ler 156 capítulos até o fim do ano, e veja se está no ritmo.",
    points: [
      { title: "Marque o dia", text: "Um toque e pronto. A sequência mostra há quantos dias você não falha." },
      { title: "Do seu jeito", text: "Todo dia, em dias da semana que você escolher, ou algumas vezes por semana." },
      { title: "Metas com quantidade", text: "Diga quanto quer juntar e até quando. O Aurevo mostra o que já foi feito e quanto falta por semana." },
      { title: "Um quadro do ano", text: "Veja o ano inteiro de relance: onde você foi constante e onde pode melhorar." },
      { title: "Com imagem e anotações", text: "Dê uma imagem a cada hábito e escreva uma nota nos dias que quiser lembrar." },
    ],
    scene: "Você quer ler 12 livros neste ano. Em junho o Aurevo mostra que está à frente do ritmo.",
    audiences: ["organizar", "treino", "grupos"],
  },
  {
    slug: "dinheiro",
    name: "Dinheiro",
    short: "Saiba quanto realmente está livre, sem planilha.",
    headline: "Quanto do seu dinheiro está realmente livre?",
    intro:
      "Depois das contas que ainda vão vencer, quanto sobra? O Aurevo responde isso logo na primeira tela e ajuda você a acompanhar gastos, contas, cartões e metas.",
    points: [
      { title: "Dinheiro livre", text: "O valor que é seu de verdade, já descontando o que ainda vai ser pago." },
      { title: "Contas a pagar", text: "Veja o que vence nos próximos dias e receba um aviso antes do vencimento." },
      { title: "Cartão e parcelas", text: "Acompanhe a fatura, as parcelas que ainda faltam e quanto você já usou do limite." },
      { title: "Traga o extrato do banco", text: "Escolha o arquivo do seu banco, confira os lançamentos e importe só o que quiser." },
      { title: "Categorias, limites e metas", text: "Defina quanto espera gastar em cada categoria e guarde dinheiro para o que importa." },
    ],
    scene: "Dia 20: o saldo parece bom, mas o Aurevo lembra das contas que vencem até o fim do mês.",
    audiences: ["dinheiro", "casais", "familias"],
  },
  {
    slug: "treinos",
    name: "Treinos",
    short: "Fichas, cronômetros e sua evolução, até sem sinal na academia.",
    headline: "Do treino de hoje à sua evolução",
    intro:
      "Monte suas fichas, treine com o descanso contado por você e acompanhe cargas e recordes. Há também treinos por tempo, como intervalado, tiros e circuitos.",
    points: [
      { title: "Fichas prontas ou suas", text: "Mais de 70 exercícios para escolher, ou crie os seus. Compartilhe uma ficha com quem treina com você." },
      { title: "Treino guiado", text: "Marque cada série, veja o que fez da última vez e deixe o descanso contar sozinho, com aviso no fim." },
      { title: "Treinos por tempo", text: "Intervalado, rounds, tiros, contínuo e outros, com os tempos de trabalho e descanso que você definir." },
      { title: "Sua evolução", text: "Gráficos, recordes e o histórico de cada treino." },
      { title: "Sem sinal, sem problema", text: "O treino em andamento fica guardado no seu aparelho e sobe depois, quando a internet voltar." },
    ],
    scene: "Na academia o sinal falha, mas a ficha abre, o descanso conta e o treino é salvo do mesmo jeito.",
    audiences: ["treino", "grupos"],
  },
  {
    slug: "agenda",
    name: "Agenda",
    short: "Compromissos e prazos por dia, em lista ou no mês.",
    headline: "Seus dias, sem surpresa",
    intro:
      "Compromissos, prazos e o que está marcado para cada dia, juntos. Veja em lista ou no mês e adicione algo direto no dia que quiser.",
    points: [
      { title: "Tudo com data num lugar", text: "Compromissos, tarefas com prazo, metas e contas a vencer aparecem no mesmo calendário." },
      { title: "Lista ou mês", text: "Veja os próximos dias em lista, ou o mês inteiro de uma vez." },
      { title: "Adicione no dia", text: "Toque num dia e crie o compromisso já com a data certa." },
      { title: "Atrasos à vista", text: "O que passou do prazo aparece em destaque, para você resolver ou remarcar." },
    ],
    scene: "Na segunda de manhã você vê a semana toda e descobre que quinta está cheia, a tempo de reorganizar.",
    audiences: ["organizar", "familias"],
  },
  {
    slug: "casal-e-familia",
    name: "Casal e Família",
    short: "Divida o que quiser com quem vive com você, e só isso.",
    headline: "Organizar a vida a dois, ou em família",
    intro:
      "Convide a pessoa que vive com você. Vocês compartilham tarefas, listas e contas, e o resto continua só de cada um. Na Família, há também um espaço seguro para as crianças.",
    points: [
      { title: "Você escolhe o que compartilhar", text: "Nada é compartilhado sem você querer. Tarefas, listas, contas e metas, uma a uma." },
      { title: "Despesas do casal", text: "Divida as despesas ao meio, em porcentagem ou pela renda, e veja quem deve quanto. O Aurevo só organiza: não mexe no seu dinheiro." },
      { title: "Lista de compras de todos", text: "Quem estiver no mercado vê a lista atualizada e marca o que já pegou." },
      { title: "Modo Kids", text: "Missões, pontos e recompensas para as crianças, com os responsáveis no controle e sem conta própria para a criança." },
      { title: "Sair quando quiser", text: "Quem sai leva o que é seu, e o que foi compartilhado continua com quem ficou." },
    ],
    scene: "Vocês combinam as contas da casa e o Aurevo mostra, no fim do mês, quanto cada um colocou.",
    audiences: ["casais", "familias"],
  },
  {
    slug: "grupos",
    name: "Grupos",
    short: "Acompanhe os avanços de amigos e turmas, com privacidade.",
    headline: "Evoluir junto, sem expor o que é seu",
    intro:
      "Crie um grupo de até 20 pessoas e acompanhem os hábitos e treinos uns dos outros. Cada pessoa escolhe o que mostra, e nos treinos o grupo vê só o dia, o tempo e o número de séries.",
    points: [
      { title: "Entre por convite", text: "Quem criou o grupo gera um código ou um link, que vale por alguns dias e serve para uma pessoa." },
      { title: "Cada um mostra o que quer", text: "Ao entrar, você não mostra nada. Marque os hábitos que quer compartilhar, um a um." },
      { title: "Treino sem exposição", text: "O grupo vê que você treinou, por quanto tempo e quantas séries. Cargas e fichas ficam só com você." },
      { title: "Sequências e metas", text: "Veja a sequência de cada pessoa e o progresso das metas, para um incentivar o outro." },
      { title: "Sair é simples", text: "Quando você sai, o que mostrava deixa de aparecer." },
    ],
    scene: "A turma da corrida combina três treinos por semana, e cada um vê quem já cumpriu a meta.",
    audiences: ["grupos", "treino"],
  },
];

export interface Audience {
  slug: string;
  name: string;
  /** Como a pessoa se reconhece. */
  recognize: string[];
  /** O que o Aurevo faz por ela. */
  helps: string;
  /** Páginas de área que mais interessam. */
  areas: string[];
}

export const AUDIENCES: Audience[] = [
  {
    slug: "organizar",
    name: "Quem quer organizar o dia a dia",
    recognize: [
      "Anota tarefas em vários lugares e esquece algumas.",
      "Quer criar bons hábitos e manter a constância.",
      "Gosta de ver o dia inteiro numa tela só.",
    ],
    helps: "Reúne tarefas, hábitos, listas e agenda numa tela chamada Hoje, que mostra só o que importa para o dia.",
    areas: ["tarefas", "habitos", "agenda"],
  },
  {
    slug: "dinheiro",
    name: "Quem quer ver o dinheiro com clareza",
    recognize: [
      "Olha o saldo e não sabe quanto realmente pode gastar.",
      "Perde o vencimento de contas ou se confunde com parcelas.",
      "Quer guardar para algo, mas não sabe por onde começar.",
    ],
    helps: "Mostra quanto está livre depois das contas, avisa o que vai vencer e ajuda a guardar para as suas metas.",
    areas: ["dinheiro", "agenda"],
  },
  {
    slug: "casais",
    name: "Casais",
    recognize: [
      "Divide a casa, as compras e as contas com outra pessoa.",
      "Quer combinar quem faz o quê sem cobrança.",
      "Prefere manter parte das coisas só sua.",
    ],
    helps: "Um espaço a dois para tarefas, listas e despesas, com a escolha de compartilhar item por item.",
    areas: ["casal-e-familia", "tarefas", "dinheiro"],
  },
  {
    slug: "familias",
    name: "Famílias com crianças",
    recognize: [
      "Precisa coordenar a rotina da casa entre vários adultos.",
      "Quer ensinar responsabilidade às crianças de forma leve.",
      "Quer que as crianças usem o aplicativo com segurança.",
    ],
    helps: "Rotina compartilhada e o Modo Kids, com missões e recompensas, sempre sob o cuidado dos responsáveis.",
    areas: ["casal-e-familia", "tarefas", "agenda"],
  },
  {
    slug: "treino",
    name: "Quem treina",
    recognize: [
      "Treina na academia, na rua ou em casa e quer registrar a evolução.",
      "Faz treinos por tempo e precisa de um cronômetro que não atrapalhe.",
      "Quer saber o que carregou na última vez.",
    ],
    helps: "Fichas, treino guiado com descanso e cronômetros, recordes e histórico, tudo funcionando mesmo sem sinal.",
    areas: ["treinos", "habitos"],
  },
  {
    slug: "grupos",
    name: "Amigos, turmas e clubes",
    recognize: [
      "Tem uma turma de corrida, treino, estudo ou leitura.",
      "Gosta de se motivar vendo o avanço dos outros.",
      "Não quer expor mais do que escolheu.",
    ],
    helps: "Grupos de até 20 pessoas, em que cada um escolhe o que mostrar e o grupo acompanha sequências e metas.",
    areas: ["grupos", "habitos", "treinos"],
  },
];

export const FAQ: { question: string; answer: string }[] = [
  {
    question: "O Aurevo funciona sem internet?",
    answer:
      "Sim, em boa parte. Tarefas, listas, hábitos e treinos abrem e salvam sem sinal e se atualizam quando a internet volta. O que depende de conexão, como convidar alguém ou ver o dinheiro atualizado, espera o sinal.",
  },
  {
    question: "Quem vê o que eu guardo?",
    answer:
      "Só você. Tudo começa privado, e compartilhar é uma escolha sua, item por item. A equipe que cuida do sistema vê dados de cadastro, como e-mail e plano, e nunca o que você guarda.",
  },
  {
    question: "Posso usar com a minha esposa, marido ou família?",
    answer:
      "Pode. No Casal e na Família vocês compartilham tarefas, listas e contas escolhidas. O resto continua só de cada um. Quem sai leva o que é seu.",
  },
  {
    question: "As crianças podem usar?",
    answer:
      "Sim, pelo Modo Kids da Família: missões, pontos e recompensas, sempre sob o cuidado dos responsáveis. A criança não precisa ter conta própria.",
  },
  {
    question: "O Aurevo mexe no meu dinheiro ou no meu banco?",
    answer:
      "Não. Ele só organiza: você registra os gastos ou traz o extrato do banco em arquivo. Nada é movimentado e o aplicativo não tem acesso à sua conta no banco.",
  },
  {
    question: "Funciona no iPhone e no Android?",
    answer:
      "Funciona em qualquer navegador moderno, no celular e no computador. Para ficar na tela inicial, use a opção de adicionar à tela inicial do navegador. No iPhone, os avisos só chegam depois de adicionar à tela inicial.",
  },
  {
    question: "Posso levar meus dados embora ou excluir a conta?",
    answer:
      "Pode, a qualquer momento, em Configurações. Você baixa tudo em arquivo e, se quiser, exclui a conta e os seus dados.",
  },
  {
    question: "Quantas pessoas cabem num grupo?",
    answer:
      "Até 20. Cada pessoa escolhe o que mostrar ao grupo; nos treinos, o grupo vê só o dia, o tempo e o número de séries.",
  },
  {
    question: "Quanto custa?",
    answer:
      "Os planos ainda estão sendo definidos. Na página de Planos você acompanha o que será anunciado.",
  },
];

export const NAV = [
  { href: "/o-que-faz", label: "O que faz" },
  { href: "/para-quem-e", label: "Para quem é" },
  { href: "/planos", label: "Planos" },
  { href: "/perguntas", label: "Perguntas" },
  { href: "/baixar", label: "Aplicativo" },
] as const;

/** Os endereços públicos, para o mapa do site e os buscadores. */
export const PUBLIC_PATHS = [
  "/",
  "/o-que-faz",
  ...AREAS.map((area) => `/o-que-faz/${area.slug}`),
  "/para-quem-e",
  "/planos",
  "/perguntas",
  "/baixar",
  "/cadastrar",
] as const;

export const areaBySlug = (slug: string) => AREAS.find((area) => area.slug === slug);
