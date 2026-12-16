"use client";

import { addDaysTo, agendaByDay, type TodayData } from "@aurevo/core";
import { Heading } from "@/components/ui";

const weekday = (day: string) =>
  new Intl.DateTimeFormat("pt-BR", { weekday: "short", timeZone: "UTC" }).format(new Date(`${day}T12:00:00Z`)).replace(".", "");

/**
 * A faixa dos próximos 7 dias (Aurevo-Lab): para cada dia, quantas tarefas ainda estão abertas e se há
 * meta terminando. Leva à Agenda, que tem o detalhe. Lê do aparelho, então funciona sem internet.
 */
export function AgendaStrip({ data, today }: { data: TodayData; today: string }) {
  const days = agendaByDay(data);
  const week = Array.from({ length: 7 }, (_, i) => addDaysTo(today, i));
  return (
    <section aria-labelledby="proximos" className="mb-4">
      <div className="mb-1 flex items-baseline justify-between gap-3">
        <Heading level={2} id="proximos">
          Próximos dias
        </Heading>
        {/* Navegação completa: sem rede, o service worker entrega a tela guardada. */}
        <a href="/agenda" className="inline-flex min-h-11 items-center font-semibold text-brand">
          Abrir a agenda
        </a>
      </div>
      <ul className="grid grid-cols-7 gap-1.5">
        {week.map((day) => {
          const entry = days.get(day);
          const open = entry?.tasks.filter((task) => !task.doneAt).length ?? 0;
          const goals = entry?.goals.length ?? 0;
          const label = `${weekday(day)}, dia ${Number(day.slice(8))}: ${open} ${open === 1 ? "tarefa" : "tarefas"} abertas${goals ? `, ${goals} ${goals === 1 ? "meta termina" : "metas terminam"}` : ""}`;
          return (
            <li key={day}>
              <a
                href="/agenda"
                aria-label={label}
                aria-current={day === today ? "date" : undefined}
                className={`flex min-h-16 flex-col items-center justify-center rounded-md border px-1 py-2 text-center ${
                  day === today ? "border-brand bg-brand text-on-brand" : "border-line bg-surface-200"
                }`}
              >
                <span className="text-[0.6875rem] uppercase">{weekday(day)}</span>
                <span className="font-display text-lg font-semibold tabular-nums">{Number(day.slice(8))}</span>
                <span aria-hidden className="text-[0.6875rem]">
                  {open + goals > 0 ? `${open + goals}` : "·"}
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
