"use client";

import { WEEKDAYS, weekdayOf } from "@aurevo/core";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";

interface Props {
  /** Quanto foi feito em cada dia marcado. */
  amounts: Record<string, number>;
  /** Primeiro e último dia que podem ser escolhidos. */
  min: string;
  max: string;
  /** Mostra o número do dia marcado, quando a quantidade importa. */
  showAmounts?: boolean;
  selected?: string;
  onPick: (day: string) => void;
}

const monthName = (month: string) =>
  new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${month}-01T12:00:00Z`),
  );

function shiftMonth(month: string, by: number) {
  const date = new Date(`${month}-01T12:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + by);
  return date.toISOString().slice(0, 7);
}

const brDay = (day: string) => day.split("-").reverse().join("/");

/** Um mês por vez, de segunda a domingo. */
export function MonthCalendar({ amounts, min, max, showAmounts, selected, onPick }: Props) {
  const [month, setMonth] = useState(max.slice(0, 7));
  const [year, number] = month.split("-").map(Number) as [number, number];
  const length = new Date(Date.UTC(year, number, 0)).getUTCDate();
  const blanks = (weekdayOf(`${month}-01`) + 6) % 7;
  const arrow = "flex size-11 items-center justify-center rounded-full text-brand disabled:opacity-30";

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          aria-label="Mês anterior"
          disabled={month <= min.slice(0, 7)}
          onClick={() => setMonth(shiftMonth(month, -1))}
          className={arrow}
        >
          <ChevronLeft aria-hidden className="size-5" />
        </button>
        <p aria-live="polite" className="font-semibold first-letter:uppercase">
          {monthName(month)}
        </p>
        <button
          type="button"
          aria-label="Próximo mês"
          disabled={month >= max.slice(0, 7)}
          onClick={() => setMonth(shiftMonth(month, 1))}
          className={arrow}
        >
          <ChevronRight aria-hidden className="size-5" />
        </button>
      </div>
      <div aria-hidden className="grid grid-cols-7 text-center text-[0.6875rem] text-ink-muted">
        {[1, 2, 3, 4, 5, 6, 0].map((day) => (
          <span key={day}>{WEEKDAYS[day]}</span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {Array.from({ length: blanks }, (_, i) => (
          <span key={`blank-${i}`} />
        ))}
        {Array.from({ length }, (_, i) => {
          const day = `${month}-${String(i + 1).padStart(2, "0")}`;
          const amount = amounts[day];
          const open = day >= min && day <= max;
          return (
            <button
              key={day}
              type="button"
              disabled={!open && !amount}
              aria-pressed={Boolean(amount)}
              aria-label={`${brDay(day)}: ${amount ? (showAmounts ? `feito ${amount}` : "feito") : "sem marcação"}`}
              onClick={() => open && onPick(day)}
              className={`flex min-h-11 flex-col items-center justify-center rounded-md text-[0.8125rem] leading-tight tabular-nums disabled:opacity-35 ${
                amount ? "bg-brand font-semibold text-on-brand" : "bg-surface-300"
              } ${day === selected ? "ring-2 ring-ink ring-offset-1" : ""}`}
            >
              <span>{i + 1}</span>
              {showAmounts && amount ? <span className="text-[0.6875rem]">×{amount}</span> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
