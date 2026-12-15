"use client";

import { Heading } from "@/components/ui";
import { useState, useTransition } from "react";
import { setGroupHabit, setGroupWorkouts } from "./actions";

interface Props {
  spaceId: string;
  workouts: boolean;
  habits: { id: string; title: string; shared: boolean }[];
}

/** O que a própria pessoa mostra ao grupo. Cada marca vale na hora e pode ser desfeita. */
export function SharePanel({ spaceId, workouts, habits }: Props) {
  const [error, setError] = useState<string>();
  const [, start] = useTransition();
  // A marca muda na hora; se o servidor recusar, volta ao que era.
  const [workoutsOn, setWorkoutsOn] = useState(workouts);
  const [shared, setShared] = useState(() => new Set(habits.filter((h) => h.shared).map((h) => h.id)));

  function change(undo: () => void, run: () => Promise<{ error?: string }>) {
    setError(undefined);
    start(async () => {
      try {
        const result = await run();
        if (result.error) {
          undo();
          setError(result.error);
        }
      } catch {
        undo();
        setError("Sem conexão. Esta parte precisa de internet.");
      }
    });
  }

  return (
    <section aria-labelledby="meu-compartilhar" className="card flex flex-col gap-3">
      <div>
        <Heading level={2} id="meu-compartilhar">
          O que você mostra ao grupo
        </Heading>
        <p className="text-ink-muted">
          Nada é compartilhado até você marcar. Os outros veem só os dias marcados, a sequência e o
          progresso da meta.
        </p>
      </div>
      <label className="flex min-h-11 items-start gap-3">
        <input
          type="checkbox"
          className="mt-1 size-5 accent-[var(--brand)]"
          checked={workoutsOn}
          onChange={(event) => {
            const on = event.target.checked;
            setWorkoutsOn(on);
            change(() => setWorkoutsOn(!on), () => setGroupWorkouts(spaceId, on));
          }}
        />
        <span>
          <span className="block font-semibold">Meus treinos</span>
          <span className="text-[0.8125rem] text-ink-muted">
            Só o dia, o tempo e o número de séries. Nunca cargas, repetições, exercícios nem fichas.
          </span>
        </span>
      </label>
      <fieldset className="flex flex-col">
        <legend className="mb-1 font-semibold">Meus hábitos</legend>
        {habits.length === 0 && (
          <p className="text-ink-muted">Você ainda não tem hábitos. Crie um em Hábitos para poder compartilhá-lo.</p>
        )}
        {habits.map((habit) => (
          <label key={habit.id} className="flex min-h-11 items-center gap-3">
            <input
              type="checkbox"
              className="size-5 accent-[var(--brand)]"
              checked={shared.has(habit.id)}
              onChange={(event) => {
                const on = event.target.checked;
                const flip = (to: boolean) =>
                  setShared((current) => {
                    const next = new Set(current);
                    if (to) next.add(habit.id);
                    else next.delete(habit.id);
                    return next;
                  });
                flip(on);
                change(() => flip(!on), () => setGroupHabit(spaceId, habit.id, on));
              }}
            />
            <span className="min-w-0 break-words">{habit.title}</span>
          </label>
        ))}
      </fieldset>
      {error && (
        <p role="alert" className="text-negative">
          {error}
        </p>
      )}
    </section>
  );
}
