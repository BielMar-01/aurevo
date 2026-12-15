import {
  Dumbbell,
  Flag,
  HeartPulse,
  House,
  ListTodo,
  PawPrint,
  Plus,
  Search,
  Settings,
  Target,
  UserRound,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** O "+": não troca de tela, abre o modal de criar. */
  launch?: boolean;
  /** Fora da barra de baixo do celular: aparece só no menu lateral (e na faixa do topo, no celular). */
  wide?: boolean;
}

/** Ordem da barra inferior: o "+" fica no centro. O resto vai para o menu lateral. */
export const NAV_ITEMS: NavItem[] = [
  { href: "/hoje", label: "Hoje", icon: House },
  { href: "/tarefas", label: "Tarefas", icon: ListTodo },
  { href: "/lancar", label: "Criar", icon: Plus, launch: true },
  { href: "/habitos", label: "Hábitos", icon: Target },
  { href: "/dinheiro", label: "Dinheiro", icon: Wallet },
  { href: "/busca", label: "Buscar", icon: Search, wide: true },
  { href: "/treinos", label: "Treinos", icon: Dumbbell, wide: true },
  { href: "/metas", label: "Metas", icon: Flag, wide: true },
  { href: "/casa", label: "Casa e pets", icon: PawPrint, wide: true },
  { href: "/saude", label: "Saúde", icon: HeartPulse, wide: true },
  { href: "/espacos", label: "Espaços", icon: Users, wide: true },
  { href: "/perfil", label: "Perfil", icon: UserRound, wide: true },
  { href: "/configuracoes", label: "Ajustes", icon: Settings, wide: true },
];

/** A faixa de atalhos do topo no celular: o que a barra de baixo não comporta. */
export const MOBILE_SHORTCUTS = NAV_ITEMS.filter((item) =>
  ["/treinos", "/espacos", "/metas", "/casa", "/saude"].includes(item.href),
);
