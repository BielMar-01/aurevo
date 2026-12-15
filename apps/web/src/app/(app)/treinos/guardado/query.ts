/** O que a pessoa pediu no endereço: a aba, a ficha ou o exercício. Lido só no aparelho. */
export function parseQuery(search: string) {
  const params = new URLSearchParams(search);
  const pick = (name: string) => params.get(name)?.slice(0, 80) ?? null;
  return {
    tab: pick("aba") === "exercicios" ? ("exercicios" as const) : ("fichas" as const),
    plan: pick("ficha"),
    exercise: pick("exercicio"),
  };
}

/** O endereço de uma visão da tela guardada. */
export const savedHref = (query: Record<string, string>) =>
  `/treinos/guardado${Object.keys(query).length > 0 ? `?${new URLSearchParams(query)}` : ""}`;
