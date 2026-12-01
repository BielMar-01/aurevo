import Link from "next/link";

export const KINDS = {
  expense: "Gastos",
  income: "Receitas",
  other: "Transferências e recebimentos",
} as const;

export type Filters = {
  q?: string;
  tipo?: keyof typeof KINDS;
  categoria?: string;
  conta?: string;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** O que vale dos parâmetros do endereço; o resto é ignorado. */
export function readFilters(params: Record<string, string | undefined>): Filters {
  const filters: Filters = {};
  const q = params.q?.trim().slice(0, 80);
  if (q) filters.q = q;
  if (params.tipo && Object.hasOwn(KINDS, params.tipo)) filters.tipo = params.tipo as keyof typeof KINDS;
  if (params.categoria?.trim()) filters.categoria = params.categoria.trim().slice(0, 60);
  if (params.conta && UUID.test(params.conta)) filters.conta = params.conta;
  return filters;
}

interface Row {
  kind: string;
  category: string | null;
  account_id: string;
}

/** Aplica os filtros. `text` junta o que a busca por texto procura. */
export function filterEntries<T extends Row>(
  entries: T[],
  filters: Filters,
  text: (entry: T) => string,
  matches: (text: string, query: string) => boolean,
): T[] {
  return entries.filter(
    (entry) =>
      (!filters.q || matches(text(entry), filters.q)) &&
      (!filters.tipo ||
        (filters.tipo === "other" ? entry.kind !== "expense" && entry.kind !== "income" : entry.kind === filters.tipo)) &&
      (!filters.categoria || entry.category === filters.categoria) &&
      (!filters.conta || entry.account_id === filters.conta),
  );
}

interface Props {
  filters: Filters;
  /** AAAA-MM do mês que está na tela. */
  month: string;
  accounts: { id: string; name: string }[];
  categories: string[];
}

/** Um formulário comum, que manda os filtros no endereço: funciona até sem JavaScript. */
export function EntryFilters({ filters, month, accounts, categories }: Props) {
  const active = Object.keys(filters).length > 0;
  return (
    <details open={active} className="card">
      <summary className="flex min-h-11 cursor-pointer items-center font-semibold">
        Buscar e filtrar{active && " (ativo)"}
      </summary>
      <form method="get" className="mt-2 flex flex-col gap-3">
        <input type="hidden" name="mes" value={month} />
        <label className="flex flex-col gap-1 font-semibold">
          Texto
          <input name="q" type="search" defaultValue={filters.q} autoComplete="off" placeholder="Descrição ou categoria" className="field font-normal" />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 font-semibold">
            Tipo
            <select name="tipo" defaultValue={filters.tipo ?? ""} className="field font-normal">
              <option value="">Todos</option>
              {Object.entries(KINDS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 font-semibold">
            Categoria
            <select name="categoria" defaultValue={filters.categoria ?? ""} className="field font-normal">
              <option value="">Todas</option>
              {categories.map((category) => (
                <option key={category} value={category}>{category}</option>
              ))}
            </select>
          </label>
        </div>
        <label className="flex flex-col gap-1 font-semibold">
          Conta
          <select name="conta" defaultValue={filters.conta ?? ""} className="field font-normal">
            <option value="">Todas</option>
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>{account.name}</option>
            ))}
          </select>
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <button className="button-primary">Filtrar</button>
          {active && (
            <Link href={`/dinheiro/lancamentos?mes=${month}`} className="min-h-11 content-center font-semibold text-brand">
              Limpar filtros
            </Link>
          )}
        </div>
      </form>
    </details>
  );
}
