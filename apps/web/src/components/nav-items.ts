import {
  BookOpen,
  CalendarDays,
  Dumbbell,
  Flag,
  HeartPulse,
  House,
  ListTodo,
  NotebookPen,
  PawPrint,
  Settings,
  ShoppingBasket,
  Target,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

/**
 * O menu lateral e o menu rápido (grupos do Aurevo-Lab). Buscar, Avisos, Tema e Perfil ficam no
 * cabeçalho; o que não cabe aqui (Resumo, Foco, Assistente...) está no Índice, que lista todas as
 * telas (INDEX_CHAPTERS). Diário e Devocional entram na etapa R10.
 */
export const NAV_GROUPS: NavGroup[] = [
  {
    title: "01 · Organizar",
    items: [
      { href: "/hoje", label: "Hoje", icon: House },
      { href: "/agenda", label: "Agenda", icon: CalendarDays },
      { href: "/tarefas", label: "Tarefas", icon: ListTodo },
      { href: "/listas", label: "Listas", icon: ShoppingBasket },
      { href: "/habitos", label: "Hábitos", icon: Target },
      { href: "/metas", label: "Metas", icon: Flag },
    ],
  },
  {
    title: "02 · Minha vida",
    items: [
      { href: "/dinheiro", label: "Dinheiro", icon: Wallet },
      { href: "/treinos", label: "Treinos", icon: Dumbbell },
      { href: "/saude", label: "Saúde", icon: HeartPulse },
      { href: "/devocional", label: "Devocional", icon: BookOpen },
      { href: "/diario", label: "Diário", icon: NotebookPen },
      { href: "/casa", label: "Casa e pets", icon: PawPrint },
    ],
  },
  {
    title: "03 · Compartilhar",
    items: [
      { href: "/espacos", label: "Espaços", icon: Users },
      { href: "/configuracoes", label: "Ajustes", icon: Settings },
    ],
  },
];

/** Lugares da barra de baixo no celular; o "Criar" fica no centro e o Menu abre o Índice. */
export const BOTTOM_ITEMS: NavItem[] = [
  { href: "/hoje", label: "Hoje", icon: House },
  { href: "/tarefas", label: "Tarefas", icon: ListTodo },
  { href: "/dinheiro", label: "Dinheiro", icon: Wallet },
];

export interface IndexChapter {
  title: string;
  routes: { href: string; label: string }[];
}

const chapter = (title: string, base: string, entries: Record<string, string>): IndexChapter => ({
  title,
  routes: Object.entries(entries).map(([label, path]) => ({
    label,
    href: `${base}${path ? `/${path}` : ""}` || "/",
  })),
});

/**
 * Todas as telas de quem está conectado, por capítulo (os mesmos do Lab). É a fonte do Índice, do
 * caminho do cabeçalho e do teste de alcance: tela nova sem entrada aqui faz o teste falhar.
 * Telas com parâmetro (ficha, grupo, convite, lista recebida) abrem a partir da tela-mãe.
 */
export const INDEX_CHAPTERS: IndexChapter[] = [
  chapter("Meu dia", "", {
    Hoje: "hoje",
    Tarefas: "tarefas",
    Rotinas: "tarefas/rotinas",
    Agenda: "agenda",
    "Assinar calendário": "agenda/assinar",
    "Importar agenda": "agenda/importar",
    Listas: "listas",
    "Compartilhar lista": "listas/compartilhar",
    Hábitos: "habitos",
    Metas: "metas",
    Foco: "foco",
    Resumo: "resumo",
    "Revisão semanal": "resumo/revisao",
  }),
  chapter("Finanças", "/dinheiro", {
    Dinheiro: "",
    Cartões: "cartoes",
    Lançamentos: "lancamentos",
    Planejamento: "planejamento",
    Fechamento: "fechamento",
    "Importar extrato": "importar",
  }),
  chapter("Treino e saúde", "/treinos", {
    Treinos: "",
    Programa: "programa",
    Biblioteca: "exercicios",
    Treinar: "treinar",
    Evolução: "evolucao",
    Guardados: "guardado",
  }),
  chapter("Vida pessoal", "", {
    Saúde: "saude",
    "Casa e pets": "casa",
    Espaços: "espacos",
    Casal: "espacos/casal",
    Atividade: "espacos/atividade",
    Responsáveis: "espacos/familia/kids",
    "Modo criança": "kids",
    Parear: "kids/parear",
  }),
  chapter("Extras", "", {
    Diário: "diario",
    Devocional: "devocional",
    Atlas: "atlas",
  }),
  chapter("Ferramentas", "", {
    Perfil: "perfil",
    "Falhas pessoais": "perfil/falhas",
    Assistente: "assistente",
    Avisos: "avisos",
    Buscar: "busca",
    Lançar: "lancar",
    "Sem conexão": "offline",
  }),
  chapter("Preferências", "/configuracoes", {
    Ajustes: "",
    Aparência: "aparencia",
    "Conta e dados": "conta",
    "Conexões de IA": "conexoes-ia",
    "Preferências de fé": "devocional",
    "Dinheiro livre": "dinheiro",
    "Personalizar Hoje": "hoje",
    Lixeira: "lixeira",
    "Novos itens": "novos-itens",
    Períodos: "periodos",
    Segurança: "seguranca",
    Expediente: "trabalho",
  }),
];

/** Capítulo e nome da tela de um endereço (o mais específico que combina), para o caminho do topo. */
export function locate(pathname: string): { chapter: string; label: string } | undefined {
  let best: { chapter: string; label: string; length: number } | undefined;
  for (const { title, routes } of INDEX_CHAPTERS) {
    for (const { href, label } of routes) {
      if ((pathname === href || pathname.startsWith(`${href}/`)) && (!best || href.length > best.length)) {
        best = { chapter: title, label, length: href.length };
      }
    }
  }
  return best && { chapter: best.chapter, label: best.label };
}

/** O item do menu lateral que fica marcado em cada endereço. */
export function isActive(href: string, pathname: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}
