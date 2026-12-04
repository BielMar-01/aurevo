/** Funções contadas nos relatórios do administrador: só o nome da tela, nunca quem abriu nem o que havia nela. */
export const TRACKED_FEATURES = [
  "hoje", "tarefas", "agenda", "listas", "habitos", "resumo", "dinheiro", "treinos",
  "saude", "metas", "casa", "espacos", "busca", "configuracoes", "perfil", "avisos",
] as const;
export type TrackedFeature = (typeof TRACKED_FEATURES)[number];

/** A função de um endereço (/habitos/ano vira "habitos"); null para o que não é contado. */
export function featureOfPath(pathname: string): TrackedFeature | null {
  const first = pathname.split("/")[1] ?? "";
  return (TRACKED_FEATURES as readonly string[]).includes(first) ? (first as TrackedFeature) : null;
}

/** Nomes para o painel. */
export const FEATURE_LABELS: Record<string, string> = {
  hoje: "Hoje", tarefas: "Tarefas", agenda: "Agenda", listas: "Listas", habitos: "Hábitos", resumo: "Resumo da semana",
  dinheiro: "Dinheiro", treinos: "Treinos", saude: "Saúde", metas: "Metas de vida", casa: "Casa e pets",
  espacos: "Espaços", busca: "Busca", configuracoes: "Configurações", perfil: "Perfil", avisos: "Avisos",
  tasks: "Tarefas", habits: "Hábitos (marcações)", lists: "Listas", money: "Dinheiro", workouts: "Treinos", health: "Saúde",
  life_goals: "Metas de vida", work_area: "Área de trabalho", couple: "Casal", family: "Família", group: "Grupos",
  share_links: "Listas por link",
};
