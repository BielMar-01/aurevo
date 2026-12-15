import { Heading } from "@/components/ui";
import { activeSummary, recentWeeks } from "@aurevo/core";

const WEEKS = 16;
const brDay = (day: string) => day.split("-").reverse().join("/");

/** Os dias em que a pessoa fez alguma coisa. */
export function ActiveDays({ days, today }: { days: string[]; today: string }) {
  const { total, streak, last30 } = activeSummary(days, today);
  const active = new Set(days);
  const numbers = [
    { value: total, label: total === 1 ? "dia ativo" : "dias ativos" },
    { value: streak, label: streak === 1 ? "dia seguido" : "dias seguidos" },
    { value: last30, label: "nos últimos 30" },
  ];

  return (
    <section className="card">
      <Heading level={2}>Dias ativos</Heading>
      <p className="mt-1 text-ink-muted">
        Contam os dias em que você fez algo: concluiu, marcou ou anotou. Só entrar no app não conta.
      </p>
      <dl className="mt-3 grid grid-cols-3 gap-2">
        {numbers.map((item) => (
          <div key={item.label} className="flex flex-col-reverse justify-end rounded-md bg-surface-300 p-3 text-center">
            <dt className="text-[0.8125rem] leading-4 text-ink-muted">{item.label}</dt>
            <dd className="font-display text-4xl leading-10 font-semibold tabular-nums">{item.value}</dd>
          </div>
        ))}
      </dl>
      <div
        role="img"
        aria-label={`Nas últimas ${WEEKS} semanas: ${recentWeeks(today, WEEKS).filter((day) => active.has(day)).length} dias ativos`}
        className="mt-4 grid grid-flow-col grid-rows-7 gap-1"
      >
        {recentWeeks(today, WEEKS).map((day) => (
          <span
            key={day}
            title={brDay(day)}
            className={`aspect-square rounded-[2px] ${
              day > today
                ? "bg-transparent"
                : active.has(day)
                  ? "bg-brand"
                  : "border border-line bg-surface-100"
            } ${day === today ? "outline-2 outline-ink" : ""}`}
          />
        ))}
      </div>
      <p className="mt-2 text-[0.8125rem] text-ink-muted">
        Últimas {WEEKS} semanas. Cada coluna é uma semana, de segunda a domingo.
      </p>
    </section>
  );
}
