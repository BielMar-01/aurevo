/**
 * Alerta de recusas na sincronização (RN-201). Quando o servidor recusa operações do aparelho, o
 * registro de falhas ganha uma linha com o tipo e a quantidade, nunca o conteúdo (títulos, valores,
 * nomes). Várias recusas de uma vez é o sinal de um banco atrasado em relação ao site.
 */
export interface RejectionReport {
  /** Texto curto para o registro de falhas. */
  message: string;
  /** Quantas de cada tipo, para achar a causa. */
  detail: string;
  /** Muitas recusas num lote só: vale olhar logo. */
  serious: boolean;
}

/** A partir de {que lote foi enviado} e {o que o servidor respondeu}. Sem recusas, null. */
export function rejectionReport(
  operations: readonly { id: string; type?: unknown }[],
  results: readonly { id: string; status: string }[],
): RejectionReport | null {
  const refused = new Set(results.filter((result) => result.status === "rejected").map((result) => result.id));
  if (refused.size === 0) return null;
  const counts = new Map<string, number>();
  for (const op of operations) if (refused.has(op.id)) {
    const type = typeof op.type === "string" ? op.type.slice(0, 40) : "desconhecida";
    counts.set(type, (counts.get(type) ?? 0) + 1);
  }
  const total = [...counts.values()].reduce((sum, n) => sum + n, 0);
  // Operação desconhecida no lote (não veio em `operations`) ainda conta como recusa.
  const unknown = refused.size - total;
  if (unknown > 0) counts.set("desconhecida", unknown);
  const serious = refused.size >= 3 || refused.size === results.length;
  return {
    message: `${refused.size === 1 ? "1 operação recusada" : `${refused.size} operações recusadas`} na sincronização (de ${results.length})`,
    detail: [...counts].map(([type, n]) => `${type}: ${n}`).join(", "),
    serious,
  };
}
