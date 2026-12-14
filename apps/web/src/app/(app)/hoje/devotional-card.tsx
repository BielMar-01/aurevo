"use client";

import { devotionalStats, verseOfDay } from "@aurevo/core";
import { Check, Flame } from "lucide-react";
import { enqueue } from "@/lib/offline/store";

/**
 * O versículo do dia e a ofensiva (dias seguidos). Só aparece para quem ligou o devocional em
 * Configurações; marcar o dia funciona sem internet.
 */
export function DevotionalCard({ today, days }: { today: string; days: string[] }) {
  const verse = verseOfDay(today);
  const stats = devotionalStats(days, today);

  return (
    <section aria-label="Versículo do dia" className="sticky-note mb-4">
      <h2 className="text-[0.8125rem] font-semibold tracking-wide uppercase">Versículo do dia</h2>
      <blockquote className="mt-1 font-display text-xl leading-7 break-words">“{verse.text}”</blockquote>
      <p className="mt-1 font-semibold">{verse.ref}</p>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          aria-pressed={stats.doneToday}
          onClick={() =>
            void enqueue({
              id: crypto.randomUUID(),
              itemId: crypto.randomUUID(),
              type: "setDevotional",
              day: today,
              done: !stats.doneToday,
            })
          }
          className={`inline-flex min-h-11 items-center gap-2 rounded-full px-4 font-semibold ${
            stats.doneToday ? "bg-brand text-on-brand" : "border border-line-strong bg-surface-200"
          }`}
        >
          <Check aria-hidden className="size-5" />
          {stats.doneToday ? "Feito hoje" : "Marcar como feito hoje"}
        </button>
        <p className="inline-flex items-center gap-1 font-semibold" aria-live="polite">
          <Flame aria-hidden className="size-5" />
          {stats.streak === 0
            ? "Sem ofensiva ainda"
            : stats.streak === 1
              ? "1 dia seguido"
              : `${stats.streak} dias seguidos`}
        </p>
      </div>

      <ol
        aria-label={`Últimos ${stats.recent.length} dias do devocional`}
        className="mt-3 flex gap-1"
      >
        {stats.recent.map(({ day, done }) => (
          <li
            key={day}
            title={day.split("-").reverse().join("/")}
            className={`size-5 rounded-full border border-ink/40 ${done ? "bg-ink" : ""}`}
          >
            <span className="sr-only">
              {day.split("-").reverse().join("/")}: {done ? "feito" : "não feito"}
            </span>
          </li>
        ))}
      </ol>
      {stats.best > 1 && (
        <p className="mt-2 text-[0.8125rem]">
          Maior ofensiva: {stats.best} dias · {stats.total} {stats.total === 1 ? "dia" : "dias"} no total
        </p>
      )}
    </section>
  );
}
