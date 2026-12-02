"use client";

import { groupByPeriod, worthSplitting, type DayPeriod } from "@aurevo/core";
import { CircleDashed, Moon, Sun, Sunrise } from "lucide-react";
import { useDayPeriods } from "@/lib/offline/use-day-periods";

const ICONS = { morning: Sunrise, afternoon: Sun, evening: Moon, none: CircleDashed };

interface Props<T> {
  items: T[];
  /** Desenha uma lista de itens (a de cada seção, ou a única). */
  render: (items: T[]) => React.ReactNode;
}

/**
 * Com os períodos ligados, separa em Manhã, Tarde e Noite; fora disso, ou quando nada tem
 * período, desenha a lista de sempre.
 */
export function PeriodSections<T extends { period?: DayPeriod | null; time?: string | null }>({
  items,
  render,
}: Props<T>) {
  const on = useDayPeriods();
  const groups = on ? groupByPeriod(items) : [];
  if (!on || !worthSplitting(groups)) return <>{render(items)}</>;
  return (
    <>
      {groups.map((group) => {
        const Icon = ICONS[group.key];
        return (
          <section key={group.key} aria-label={group.label} className="mt-3 first:mt-1">
            <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-ink-muted">
              <Icon aria-hidden className="size-5" strokeWidth={1.75} />
              {group.label}
            </h3>
            {render(group.items)}
          </section>
        );
      })}
    </>
  );
}
