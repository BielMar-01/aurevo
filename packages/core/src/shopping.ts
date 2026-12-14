/** Compras (RN-045): o que já foi comprado antes vira sugestão. */
import type { ListItem, SharedSpace } from "./sync";

export interface BoughtItem {
  list: string;
  /** null: das listas "Só você". */
  space: SharedSpace | null;
  title: string;
  /** Os dados da compra mais recente, para repetir. */
  quantity?: string | null;
  priceCents: number | null;
  /** "art:nome". Uma foto pertence ao item antigo e não passa para o novo. */
  image?: string | null;
  times: number;
  lastAt: string;
}

export type Purchase = Omit<BoughtItem, "times" | "lastAt"> & { doneAt: string };

/** Quantos nomes diferentes vão para o aparelho. */
const MAX_REMEMBERED = 300;

/** "Pão  Francês" e "pao francês" são o mesmo item. */
export const itemKey = (title: string) =>
  title
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/\s+/g, " ")
    .trim();

const groupKey = (entry: { list: string; space: SharedSpace | null; title: string }) =>
  `${entry.space ?? ""}|${entry.list}|${itemKey(entry.title)}`;

const artOnly = (image?: string | null) => (image?.startsWith("art:") ? image : null);

/** Junta as compras iguais de cada lista, com os dados da mais recente. */
export function summarizeBought(purchases: Purchase[]): BoughtItem[] {
  const found = new Map<string, BoughtItem>();
  for (const { doneAt, ...purchase } of purchases) {
    const key = groupKey(purchase);
    const known = found.get(key);
    const latest = !known || Date.parse(doneAt) >= Date.parse(known.lastAt);
    found.set(key, {
      ...(latest ? { ...purchase, image: artOnly(purchase.image) } : known),
      // Uma compra sem preço não apaga o último preço conhecido.
      priceCents: (latest ? (purchase.priceCents ?? known?.priceCents) : known!.priceCents) ?? null,
      times: (known?.times ?? 0) + 1,
      lastAt: latest ? doneAt : known!.lastAt,
    });
  }
  return [...found.values()]
    .sort((a, b) => Date.parse(b.lastAt) - Date.parse(a.lastAt))
    .slice(0, MAX_REMEMBERED);
}

const spaceOfItem = (item: ListItem): SharedSpace | null =>
  item.shared ? (item.space ?? "couple") : null;

const purchaseOf = (item: ListItem): Purchase => ({
  list: item.list,
  space: spaceOfItem(item),
  title: item.title,
  quantity: item.quantity ?? null,
  priceCents: item.priceCents,
  image: item.image ?? null,
  doneAt: item.doneAt!,
});

/** Um item comprado que saiu da lista, antes de o servidor contar de novo. */
export function rememberBought(bought: BoughtItem[] | undefined, item: ListItem): BoughtItem[] {
  const entry = purchaseOf(item);
  const key = groupKey(entry);
  const known = bought?.find((other) => groupKey(other) === key);
  // O servidor já pode ter contado esta compra.
  if (known && Date.parse(known.lastAt) >= Date.parse(entry.doneAt)) return bought!;
  const [added] = summarizeBought([entry]);
  return [
    { ...added!, times: (known?.times ?? 0) + 1 },
    ...(bought ?? []).filter((other) => other !== known),
  ];
}

interface SuggestionQuery {
  history: BoughtItem[];
  /** Os itens que estão nas listas agora. */
  items: ListItem[];
  list: string;
  space: SharedSpace | null;
  /** O que a pessoa está digitando. */
  typed?: string;
  limit?: number;
}

/** Os mais comprados desta lista que não estão nela esperando. */
export function suggestPurchases({ history, items, list, space, typed = "", limit = 8 }: SuggestionQuery) {
  const here = items.filter((item) => item.list === list && spaceOfItem(item) === space);
  const waiting = new Set(here.filter((item) => !item.doneAt).map((item) => itemKey(item.title)));
  const known = history.filter((entry) => entry.list === list && entry.space === space);
  const names = new Set(known.map((entry) => itemKey(entry.title)));
  // O que foi marcado agora há pouco, mesmo sem rede.
  const recent = summarizeBought(here.filter((item) => item.doneAt).map(purchaseOf)).filter(
    (entry) => !names.has(itemKey(entry.title)),
  );
  const wanted = itemKey(typed);
  return [...known, ...recent]
    .filter((entry) => {
      const name = itemKey(entry.title);
      return !waiting.has(name) && (!wanted || name !== wanted) && ` ${name}`.includes(` ${wanted}`);
    })
    .sort((a, b) => b.times - a.times || Date.parse(b.lastAt) - Date.parse(a.lastAt))
    .slice(0, limit);
}

export interface ListGroup {
  /** Chave de uma lista fixa ou id de uma lista criada. */
  key: string;
  name: string;
  items: ListItem[];
}

/**
 * A visão "Todas as listas": junta as listas que têm itens, na ordem recebida, sem somar
 * listas de espaços diferentes (quem chama já filtra o espaço).
 */
export function groupAllLists(items: ListItem[], lists: { key: string; name: string }[]): ListGroup[] {
  return lists
    .map(({ key, name }) => ({ key, name, items: items.filter((item) => item.list === key) }))
    .filter((group) => group.items.length > 0);
}

/** Totais da visão geral: itens de todas as listas e o preço estimado do que falta. */
export function allListsSummary(groups: ListGroup[]) {
  const items = groups.flatMap((group) => group.items);
  const open = items.filter((item) => !item.doneAt);
  const sum = (some: ListItem[]) => some.reduce((total, item) => total + (item.priceCents ?? 0), 0);
  return {
    lists: groups.length,
    itemCount: items.length,
    openCount: open.length,
    doneCount: items.length - open.length,
    openCents: sum(open),
    doneCents: sum(items.filter((item) => item.doneAt)),
    openWithoutPrice: open.filter((item) => item.priceCents === null).length,
  };
}
