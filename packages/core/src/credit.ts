/** Cartão de crédito: as compras parceladas, o que falta delas e o que pesa em cada mês. */

export interface InstallmentRow {
  id: string;
  /** Igual em todas as parcelas da mesma compra. */
  group: string;
  no: number;
  count: number;
  /** A data da parcela (AAAA-MM-DD). */
  day: string;
  /** Sempre positivo. */
  cents: number;
  accountId: string;
  category: string | null;
  description: string | null;
}

export interface InstallmentPlan {
  group: string;
  title: string;
  category: string | null;
  accountId: string;
  count: number;
  /** A data da primeira parcela, que é a da compra. */
  boughtOn: string;
  totalCents: number;
  /** Quanto vem por parcela: a próxima a entrar ou, se acabou, a última. */
  monthlyCents: number;
  /** Parcelas que já entraram numa fatura (data até hoje). */
  enteredCount: number;
  remainingCount: number;
  remainingCents: number;
  /** null quando não falta nenhuma. */
  nextDay: string | null;
  lastDay: string;
  parts: Pick<InstallmentRow, "id" | "no" | "day" | "cents">[];
}

const sum = (rows: { cents: number }[]) => rows.reduce((total, row) => total + row.cents, 0);

/** Uma linha por compra: primeiro as que ainda têm parcela, da que vence antes para a depois. */
export function installmentPlans(rows: InstallmentRow[], today: string): InstallmentPlan[] {
  const groups = new Map<string, InstallmentRow[]>();
  for (const row of rows) {
    const known = groups.get(row.group);
    if (known) known.push(row);
    else groups.set(row.group, [row]);
  }
  return [...groups.values()]
    .map((unsorted) => {
      const parts = [...unsorted].sort((a, b) => a.no - b.no);
      const first = parts[0]!;
      const ahead = parts.filter((part) => part.day > today);
      // Antecipadas mudam de data: a próxima é a de menor data, não a de menor número.
      const next = [...ahead].sort((a, b) => a.day.localeCompare(b.day) || a.no - b.no)[0];
      return {
        group: first.group,
        title: first.description || first.category || "Compra parcelada",
        category: first.category,
        accountId: first.accountId,
        count: first.count,
        boughtOn: first.day,
        totalCents: sum(parts),
        monthlyCents: (next ?? parts.at(-1)!).cents,
        enteredCount: parts.length - ahead.length,
        remainingCount: ahead.length,
        remainingCents: sum(ahead),
        nextDay: next?.day ?? null,
        lastDay: parts.reduce((last, part) => (part.day > last ? part.day : last), first.day),
        parts: parts.map(({ id, no, day, cents }) => ({ id, no, day, cents })),
      };
    })
    .sort(
      (a, b) =>
        Number(a.remainingCount === 0) - Number(b.remainingCount === 0) ||
        (a.nextDay ?? "").localeCompare(b.nextDay ?? "") ||
        b.boughtOn.localeCompare(a.boughtOn),
    );
}

export interface CreditSummary {
  /** O que ainda vai entrar nas faturas, de todas as compras. */
  remainingCents: number;
  activeCount: number;
  /** O mês (AAAA-MM) da última parcela que falta. */
  endsIn: string | null;
}

export function creditSummary(plans: InstallmentPlan[]): CreditSummary {
  const active = plans.filter((plan) => plan.remainingCount > 0);
  const last = active.reduce<string>((max, plan) => (plan.lastDay > max ? plan.lastDay : max), "");
  return {
    remainingCents: active.reduce((total, plan) => total + plan.remainingCents, 0),
    activeCount: active.length,
    endsIn: last ? last.slice(0, 7) : null,
  };
}

export interface MonthlyInstallments {
  /** AAAA-MM */
  month: string;
  cents: number;
  count: number;
}

/**
 * Quanto de parcela se paga em cada mês: o mês em que vence a fatura em que ela entra. Contar
 * pela data da parcela deixaria um mês vazio e outro em dobro nas compras do fim do mês.
 * `dueOf` devolve o vencimento da fatura, ou nada quando o cartão não tem fechamento informado.
 * Ficam de fora as faturas que já venceram.
 */
export function installmentSchedule(
  rows: InstallmentRow[],
  today: string,
  dueOf: (row: InstallmentRow) => string | null = () => null,
): MonthlyInstallments[] {
  const months = new Map<string, MonthlyInstallments>();
  for (const row of rows) {
    const due = dueOf(row);
    const month = (due ?? row.day).slice(0, 7);
    if (due ? due < today : month < today.slice(0, 7)) continue;
    const entry = months.get(month) ?? { month, cents: 0, count: 0 };
    months.set(month, { month, cents: entry.cents + row.cents, count: entry.count + 1 });
  }
  return [...months.values()].sort((a, b) => a.month.localeCompare(b.month));
}
