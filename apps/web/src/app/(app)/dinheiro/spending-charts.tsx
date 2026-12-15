import { formatBRL, type MonthSummary } from "@aurevo/core";
import { BarChart } from "@/components/bar-chart";
import { monthName } from "./month-nav";
import { Heading } from "@/components/ui";

/** Quantas categorias aparecem; o resto vira "Outras". */
const TOP = 6;

/** Cada categoria e a parte dela nos gastos do mês. */
function Categories({ byCategory }: { byCategory: MonthSummary["byCategory"] }) {
  const spent = byCategory.filter((entry) => entry.cents > 0);
  const total = spent.reduce((sum, entry) => sum + entry.cents, 0);
  if (total <= 0) return null;
  const shown = spent.slice(0, TOP);
  const rest = spent.slice(TOP).reduce((sum, entry) => sum + entry.cents, 0);
  const rows = [...shown, ...(rest > 0 ? [{ category: "Outras", cents: rest, other: true }] : [])];
  const max = Math.max(...rows.map((row) => row.cents));

  return (
    <div>
      <h3 className="font-semibold">Gastos por categoria</h3>
      <ul aria-label="Gastos por categoria" className="mt-1">
        {rows.map((row) => (
          <li key={row.category} className="py-1.5">
            <p className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 break-words">{row.category}</span>
              <span className="shrink-0 tabular-nums">
                <strong>{formatBRL(row.cents)}</strong>
                <span className="text-[0.8125rem] text-ink-muted"> · {Math.round((row.cents / total) * 100)}%</span>
              </span>
            </p>
            <span aria-hidden className="mt-1 block h-2 rounded-r-[4px] bg-surface-300">
              <span
                className="block h-full rounded-r-[4px]"
                style={{
                  width: `${Math.max(2, (row.cents / max) * 100)}%`,
                  background: "other" in row ? "var(--line-strong)" : "var(--brand)",
                }}
              />
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-1 text-[0.8125rem] text-ink-muted">Total de gastos: {formatBRL(total)}.</p>
    </div>
  );
}

const short = (month: string) =>
  new Intl.DateTimeFormat("pt-BR", { month: "short", timeZone: "UTC" })
    .format(new Date(`${month}T12:00:00Z`))
    .replace(".", "");

/** Para onde foi o dinheiro: as categorias do mês e os gastos dos últimos meses. */
export function SpendingCharts({
  byCategory,
  months,
}: {
  byCategory: MonthSummary["byCategory"];
  months: { month: string; expenseCents: number }[];
}) {
  const any = months.some((entry) => entry.expenseCents > 0);
  if (!any) return null;
  return (
    <section aria-label="Gráficos de gastos" className="card flex flex-col gap-4">
      <Heading level={2}>Para onde foi o dinheiro</Heading>
      <Categories byCategory={byCategory} />
      <div>
        <h3 className="font-semibold">Gastos por mês</h3>
        <BarChart
          title={`Gastos nos últimos ${months.length} meses`}
          valueHeader="Gastos"
          bars={months.map(({ month, expenseCents }) => ({
            key: month,
            label: short(month),
            name: monthName(month).replace(/^./, (c) => c.toUpperCase()),
            value: Math.max(0, expenseCents),
            text: formatBRL(expenseCents),
          }))}
        />
      </div>
    </section>
  );
}
