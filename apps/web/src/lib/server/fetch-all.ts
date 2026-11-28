const PAGE = 1000;

/**
 * Lê todas as linhas: a API devolve no máximo 1000 por vez, e um pedaço faltando daria um
 * valor errado. A consulta precisa ter uma ordem estável.
 */
export async function fetchAll<T>(
  query: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await query(from, from + PAGE - 1);
    if (error || !data) throw new Error("data_unavailable");
    rows.push(...data);
    if (data.length < PAGE) return rows;
  }
}
