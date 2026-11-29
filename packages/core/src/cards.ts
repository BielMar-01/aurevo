/** RN-063 e RN-055: o que se deve num cartão, separado por fatura. */

const iso = (year: number, month: number, day: number) =>
  new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10);

const parts = (day: string) => day.split("-").map(Number) as [number, number, number];

/** O fechamento de um mês (índice de 0 a 11), limitado ao último dia dele. */
const closingIn = (year: number, month: number, closingDay: number) =>
  iso(year, month, Math.min(closingDay, new Date(Date.UTC(year, month + 1, 0)).getUTCDate()));

/** O fechamento mais recente antes de `today` (no dia do fechamento a fatura ainda está aberta). */
export function lastClosing(today: string, closingDay: number): string {
  const [year, month] = parts(today);
  const current = closingIn(year, month - 1, closingDay);
  return today > current ? current : closingIn(year, month - 2, closingDay);
}

export function nextClosing(today: string, closingDay: number): string {
  const [year, month] = parts(today);
  const current = closingIn(year, month - 1, closingDay);
  return today > current ? closingIn(year, month, closingDay) : current;
}

/** Primeiro dia `dueDay` depois do fechamento, limitado ao fim do mês. */
export function dueAfter(closing: string, dueDay: number): string {
  const [year, month] = parts(closing);
  const inMonth = (offset: number) => {
    const lastDay = new Date(Date.UTC(year, month + offset, 0)).getUTCDate();
    return iso(year, month - 1 + offset, Math.min(dueDay, lastDay));
  };
  const same = inMonth(0);
  return same > closing ? same : inMonth(1);
}

export interface CardInput {
  today: string;
  closingDay: number;
  dueDay: number | null;
  /** Tudo o que se deve, parcelas futuras inclusive (o saldo do cartão com o sinal trocado). */
  owedCents: number;
  /** Compras e parcelas com data depois do último fechamento. */
  charges: { day: string; cents: number }[];
}

export interface CardInvoices {
  /** Fatura já fechada que ainda não foi paga. */
  closedCents: number;
  closedDueDay: string | null;
  overdue: boolean;
  /** Fatura aberta: compras até o próximo fechamento. */
  openCents: number;
  closesOn: string;
  /** Parcelas das faturas seguintes. */
  laterCents: number;
}

/** Pagamentos abatem primeiro o que é mais antigo. */
export function cardInvoices(input: CardInput): CardInvoices {
  const closed = lastClosing(input.today, input.closingDay);
  const next = nextClosing(input.today, input.closingDay);
  const after = (day: string) =>
    input.charges.reduce((sum, c) => sum + (c.day > day ? c.cents : 0), 0);

  const closedCents = Math.max(0, input.owedCents - after(closed));
  const untilNext = Math.max(0, input.owedCents - after(next));
  const closedDueDay =
    closedCents > 0 && input.dueDay ? dueAfter(closed, input.dueDay) : null;

  return {
    closedCents,
    closedDueDay,
    overdue: closedDueDay !== null && closedDueDay < input.today,
    openCents: untilNext - closedCents,
    closesOn: next,
    laterCents: Math.max(0, input.owedCents) - untilNext,
  };
}

export interface FutureInvoice {
  closesOn: string;
  dueDay: string | null;
  cents: number;
}

/** O que já está comprometido em cada fatura depois da atual, na ordem em que fecham. */
export function invoiceForecast(
  input: Pick<CardInput, "today" | "closingDay" | "dueDay" | "charges">,
): FutureInvoice[] {
  const open = nextClosing(input.today, input.closingDay);
  const totals = new Map<string, number>();
  for (const charge of input.charges) {
    if (charge.day <= open) continue;
    const closing = nextClosing(charge.day, input.closingDay);
    totals.set(closing, (totals.get(closing) ?? 0) + charge.cents);
  }
  return [...totals]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([closesOn, cents]) => ({
      closesOn,
      dueDay: input.dueDay ? dueAfter(closesOn, input.dueDay) : null,
      cents,
    }));
}
