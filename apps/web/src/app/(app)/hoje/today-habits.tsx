import { habitStreak, todayInSaoPaulo } from "@aurevo/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Circle, CircleCheck, Trash2 } from "lucide-react";
import { randomUUID } from "node:crypto";
import { createHabit, deleteHabit, setHabitCheck } from "./actions";
import { NewItemForm } from "./new-item-form";

/** Janela de histórico lida para calcular a sequência. */
const HISTORY_DAYS = 400;

export async function TodayHabits({ supabase }: { supabase: SupabaseClient }) {
  const today = todayInSaoPaulo();
  const start = new Date();
  start.setUTCDate(start.getUTCDate() - HISTORY_DAYS);
  const since = todayInSaoPaulo(start);
  const { data, error } = await supabase
    .from("items")
    .select("id, title, habit_checks(day), spaces!inner(kind)")
    .eq("kind", "habit")
    .eq("spaces.kind", "personal")
    .is("deleted_at", null)
    .gte("habit_checks.day", since)
    .order("created_at")
    .limit(100);

  return (
    <section className="card">
      <h2 className="font-display text-2xl font-bold">Hábitos de hoje</h2>
      {error ? (
        <p className="mt-3 text-ink-muted">
          Não consegui carregar seus hábitos. Atualize a página para tentar de novo.
        </p>
      ) : data.length === 0 ? (
        <p className="mt-3 text-ink-muted">Nenhum hábito ainda. Comece com um bem pequeno.</p>
      ) : (
        <ul className="mt-2 divide-y divide-line">
          {data.map((habit) => {
            const days = (habit.habit_checks as { day: string }[]).map((c) => c.day);
            const checked = days.includes(today);
            const streak = habitStreak(days, today);
            const StateIcon = checked ? CircleCheck : Circle;
            return (
              <li key={habit.id} className="flex items-center gap-1 py-2">
                <form action={setHabitCheck.bind(null, habit.id, today, !checked)}>
                  <button
                    aria-label={`${checked ? "Desmarcar" : "Marcar"} hoje: ${habit.title}`}
                    className={`flex size-11 items-center justify-center rounded-full ${checked ? "text-positive" : "text-line-strong"}`}
                  >
                    <StateIcon aria-hidden className="size-6" />
                  </button>
                </form>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold break-words">{habit.title}</p>
                  <p className="text-[13px] text-ink-muted">
                    {checked ? "Feito hoje" : "Pendente"}
                    {streak > 0 && ` · ${streak} ${streak === 1 ? "dia seguido" : "dias seguidos"}`}
                  </p>
                </div>
                <form action={deleteHabit.bind(null, habit.id)}>
                  <button
                    aria-label={`Excluir hábito: ${habit.title}`}
                    className="flex size-11 items-center justify-center rounded-full text-ink-muted"
                  >
                    <Trash2 aria-hidden className="size-5" strokeWidth={1.75} />
                  </button>
                </form>
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-4">
        <NewItemForm action={createHabit} label="Novo hábito" initialOperationId={randomUUID()} />
      </div>
    </section>
  );
}
