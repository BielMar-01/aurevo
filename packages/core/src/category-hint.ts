/** Um lançamento já feito, do mais novo para o mais antigo. */
export interface CategoryHint {
  type: "expense" | "income";
  description: string;
  category: string;
}

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");

/** A categoria que mais aparece; no empate, a usada por último. */
function usual(matches: CategoryHint[]): string | null {
  const count = new Map<string, number>();
  for (const { category } of matches) count.set(category, (count.get(category) ?? 0) + 1);
  // O Map guarda a ordem de entrada, e a ordenação é estável.
  return [...count].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

/**
 * Sugere a categoria pelo que a pessoa já lançou com uma descrição parecida: igual, depois com o
 * mesmo começo, depois com a mesma primeira palavra. Sem parecido, não sugere nada.
 */
export function suggestCategory(
  history: CategoryHint[],
  type: CategoryHint["type"],
  typed: string,
  allowed: string[],
): string | null {
  const text = plain(typed);
  if (text.length < 3) return null;
  const known = history
    .filter((entry) => entry.type === type && allowed.includes(entry.category))
    .map((entry) => ({ ...entry, description: plain(entry.description) }));

  const word = text.split(" ")[0]!;
  const tiers = [
    (description: string) => description === text,
    (description: string) => description.startsWith(text),
    (description: string) => word.length >= 4 && description.split(" ")[0] === word,
  ];
  for (const matches of tiers) {
    const found = usual(known.filter((entry) => matches(entry.description)));
    if (found) return found;
  }
  return null;
}
