/**
 * Gastos que se repetem todo mês (assinaturas, mensalidades, contas fixas), achados no histórico de
 * lançamentos. Só leitura: serve para a pessoa enxergar o quanto já está comprometido e o que vem.
 */
import { keyWords } from "./category-hint";
import { shiftMonthKey } from "./agenda";

export interface SpendEntry {
  /** AAAA-MM-DD. */
  day: string;
  /** Sempre positivo: o quanto saiu. */
  amountCents: number;
  description: string | null;
}

export interface RecurringSpend {
  /** As palavras que identificam o lugar. */
  key: string;
  /** Como a pessoa escreveu o lançamento mais recente. */
  description: string;
  /** O valor de costume (mediana). */
  amountCents: number;
  dayOfMonth: number;
  /** Quantos meses seguidos já apareceu. */
  months: number;
  lastDay: string;
  /** A próxima data esperada, AAAA-MM-DD. */
  nextDay: string;
}

/** Quanto o valor pode variar entre um mês e outro e ainda ser "o mesmo gasto". */
const TOLERANCE = 0.15;
/** Quantos meses seguidos fazem um padrão. */
const MIN_MONTHS = 3;

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle]! : Math.round((sorted[middle - 1]! + sorted[middle]!) / 2);
};

const pad = (n: number) => String(n).padStart(2, "0");
const lastDayOf = (month: string) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
const dayIn = (month: string, wanted: number) => `${month}-${pad(Math.min(wanted, lastDayOf(month)))}`;

/**
 * Procura lançamentos com o mesmo nome, valor parecido e um por mês, em pelo menos 3 meses seguidos,
 * o último deles no mês de `today` ou no anterior (o que já acabou não é "atual"). Mercado e
 * restaurante, que variam, ficam de fora pelo valor.
 */
export function detectRecurringSpend(entries: readonly SpendEntry[], today: string): RecurringSpend[] {
  const thisMonth = today.slice(0, 7);
  const groups = new Map<string, SpendEntry[]>();
  for (const entry of entries) {
    if (entry.amountCents <= 0) continue;
    const key = keyWords(entry.description ?? "").slice(0, 3).join(" ");
    if (!key) continue;
    groups.set(key, [...(groups.get(key) ?? []), entry]);
  }

  const found: RecurringSpend[] = [];
  for (const [key, list] of groups) {
    const byMonth = new Map<string, SpendEntry[]>();
    for (const entry of list) byMonth.set(entry.day.slice(0, 7), [...(byMonth.get(entry.day.slice(0, 7)) ?? []), entry]);
    // Mais de um no mês não é assinatura (compra avulsa): vale um por mês.
    if ([...byMonth.values()].some((month) => month.length > 1)) {
      for (const [month, many] of byMonth) if (many.length > 1) byMonth.delete(month);
    }
    const latest = [...byMonth.keys()].sort().at(-1);
    if (!latest || (latest !== thisMonth && latest !== shiftMonthKey(thisMonth, -1))) continue;

    // A sequência de meses seguidos que termina no mais recente.
    const run: SpendEntry[] = [];
    for (let month = latest; byMonth.has(month); month = shiftMonthKey(month, -1)) run.push(byMonth.get(month)![0]!);
    if (run.length < MIN_MONTHS) continue;

    const usual = median(run.map((entry) => entry.amountCents));
    if (run.some((entry) => Math.abs(entry.amountCents - usual) > usual * TOLERANCE)) continue;

    const dayOfMonth = median(run.map((entry) => Number(entry.day.slice(8))));
    const newest = run[0]!;
    let next = dayIn(thisMonth, dayOfMonth);
    // Se este mês já teve, ou a data já passou, a próxima é a do mês que vem.
    if (latest === thisMonth || next < today) next = dayIn(shiftMonthKey(thisMonth, 1), dayOfMonth);
    found.push({
      key,
      description: (newest.description ?? key).trim(),
      amountCents: usual,
      dayOfMonth,
      months: run.length,
      lastDay: newest.day,
      nextDay: next,
    });
  }
  return found.sort((a, b) => b.amountCents - a.amountCents || a.key.localeCompare(b.key));
}
