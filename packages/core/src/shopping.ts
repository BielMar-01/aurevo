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

// ---------- Soma dos produtos (visão "Todas as listas") ----------

/** Unidades que se somam entre si (g com kg, ml com l); o resto soma só com a mesma palavra. */
const UNIT_ALIASES: Record<string, string> = {
  un: "un", unid: "un", unids: "un", unidade: "un", unidades: "un", und: "un", x: "un",
  g: "g", gr: "g", grama: "g", gramas: "g",
  kg: "kg", kilo: "kg", kilos: "kg", quilo: "kg", quilos: "kg",
  ml: "ml", l: "l", lt: "l", litro: "l", litros: "l",
};

export interface Quantity {
  amount: number;
  /** "un", "g", "ml" ou, para o que não se converte, a palavra que a pessoa escreveu ("pacote"). */
  unit: string;
}

/**
 * Lê "2", "2 un", "500g", "1,5 kg", "2 pacotes". Sem quantidade, vale 1 unidade. Texto que não
 * começa com número ("um pouco") não dá para somar: null.
 */
export function parseQuantity(text?: string | null): Quantity | null {
  const typed = (text ?? "").trim();
  if (!typed) return { amount: 1, unit: "un" };
  const match = /^(\d+(?:[.,]\d+)?)\s*([\p{L}.]*)$/u.exec(typed);
  if (!match) return null;
  const amount = Number(match[1]!.replace(",", "."));
  const word = match[2]!.toLowerCase().replace(/\.$/, "");
  const unit = word ? (UNIT_ALIASES[word] ?? word.replace(/s$/, "")) : "un";
  if (unit === "kg") return { amount: amount * 1000, unit: "g" };
  if (unit === "l") return { amount: amount * 1000, unit: "ml" };
  return { amount, unit };
}

const trim = (n: number) => String(Math.round(n * 100) / 100).replace(".", ",");

function formatQuantity({ amount, unit }: Quantity): string {
  if (unit === "g") return amount >= 1000 ? `${trim(amount / 1000)} kg` : `${trim(amount)} g`;
  if (unit === "ml") return amount >= 1000 ? `${trim(amount / 1000)} l` : `${trim(amount)} ml`;
  if (unit === "un") return `${trim(amount)} un`;
  return `${trim(amount)} ${unit}`;
}

/** A soma de várias quantidades: "3 un", "1,5 kg" ou, se as unidades não se misturam, "2 un + 500 g". */
export function sumQuantities(texts: (string | null | undefined)[]): string {
  const totals = new Map<string, number>();
  let loose = 0;
  for (const text of texts) {
    const parsed = parseQuantity(text);
    if (!parsed) loose += 1;
    else totals.set(parsed.unit, (totals.get(parsed.unit) ?? 0) + parsed.amount);
  }
  const parts = [...totals].map(([unit, amount]) => formatQuantity({ amount, unit }));
  // O que não dá para somar ("um pouco") aparece como está, uma vez.
  if (loose > 0) parts.push(loose === 1 ? "+ 1 sem quantidade exata" : `+ ${loose} sem quantidade exata`);
  return parts.join(" + ").replace("+ +", "+");
}

export interface ProductTotal {
  key: string;
  /** O nome como foi escrito na primeira vez. */
  title: string;
  /** "3 un", "1,5 kg". */
  quantity: string;
  /** Os itens que faltam comprar, de todas as listas. */
  items: ListItem[];
  /** As listas em que ele aparece, na ordem recebida. */
  lists: { key: string; name: string }[];
  /** O preço estimado de tudo o que falta; null se nenhum tem preço. */
  priceCents: number | null;
}

/**
 * Soma o mesmo produto de várias listas: 1 chocolate no brigadeiro e 2 no pavê são 3 chocolates.
 * Só o que ainda falta comprar entra. Ordem alfabética.
 */
export function sumProducts(items: ListItem[], lists: { key: string; name: string }[]): ProductTotal[] {
  const names = new Map(lists.map((list) => [list.key, list.name]));
  const found = new Map<string, ProductTotal>();
  for (const item of items) {
    if (item.doneAt) continue;
    const key = itemKey(item.title);
    const product = found.get(key) ?? { key, title: item.title, quantity: "", items: [], lists: [], priceCents: null };
    product.items.push(item);
    if (!product.lists.some((list) => list.key === item.list)) {
      product.lists.push({ key: item.list, name: names.get(item.list) ?? item.list });
    }
    if (item.priceCents !== null) product.priceCents = (product.priceCents ?? 0) + item.priceCents;
    found.set(key, product);
  }
  return [...found.values()]
    .map((product) => ({ ...product, quantity: sumQuantities(product.items.map((item) => item.quantity)) }))
    .sort((a, b) => a.title.localeCompare(b.title, "pt-BR"));
}

export interface MarketLine {
  title: string;
  quantity: string | null;
}

/**
 * Os ingredientes de uma receita que ainda faltam na lista de Mercado (RN-207): os que já estão
 * abertos lá (mesmo nome, sem diferença de maiúsculas ou acentos) não entram de novo, e um
 * ingrediente repetido na receita vale uma vez. Os já marcados na receita ficam de fora.
 */
export function ingredientsForMarket(
  ingredients: readonly { title: string; quantity?: string | null; doneAt: string | null }[],
  marketOpen: readonly { title: string }[],
): MarketLine[] {
  const have = new Set(marketOpen.map((item) => itemKey(item.title)));
  const lines: MarketLine[] = [];
  for (const ingredient of ingredients) {
    const key = itemKey(ingredient.title);
    if (ingredient.doneAt || !key || have.has(key)) continue;
    have.add(key);
    lines.push({ title: ingredient.title, quantity: ingredient.quantity ?? null });
  }
  return lines;
}
