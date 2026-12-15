"use client";

import { Heading } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { SelectField } from "@/components/fields";
import { ModalButton } from "@/components/modal";
import { setWorkoutHabit } from "../actions";

interface Habit {
  id: string;
  title: string;
  shared: boolean;
}

/** Guardar um treino pode marcar um hábito sozinho. */
export function HabitLink({ habits, current }: { habits: Habit[]; current: string | null }) {
  const linked = habits.find((habit) => habit.id === current);
  return (
    <section aria-label="Hábito ligado aos treinos" className="card mb-4">
      <Heading level={2}>Hábito</Heading>
      <p className="text-ink-muted">
        {linked ? (
          <>
            Guardar um treino marca <strong className="text-ink break-words">{linked.title}</strong> no dia
            do treino.
          </>
        ) : (
          "Nenhum hábito é marcado ao guardar um treino."
        )}
      </p>
      {habits.length === 0 ? (
        <p className="mt-2">
          {/* Navegação completa: a tela de Hábitos também abre sem rede. */}
          <a href="/habitos" className="font-semibold text-brand">
            Crie um hábito
          </a>{" "}
          para ligar aos treinos.
        </p>
      ) : (
        <ModalButton label={linked ? "Trocar o hábito" : "Escolher um hábito"} title="Hábito dos treinos" variant="ghost">
          <ActionForm action={setWorkoutHabit} submitLabel="Salvar">
            <SelectField
              label="Marcar ao guardar um treino"
              name="habit"
              defaultValue={linked?.id ?? ""}
              options={[
                { value: "", label: "Nenhum" },
                ...habits.map((habit) => ({
                  value: habit.id,
                  label: habit.shared ? `${habit.title} (compartilhado)` : habit.title,
                })),
              ]}
            />
            <p className="text-[0.8125rem] text-ink-muted">
              Num hábito compartilhado, as outras pessoas veem a marcação, mas não o treino. Excluir um
              treino não desmarca o dia.
            </p>
          </ActionForm>
        </ModalButton>
      )}
    </section>
  );
}
