"use client";

import {
  dueAtFromDay,
  firstTaskDay,
  todayInSaoPaulo,
  WEEKDAYS,
  type Habit,
  type Person,
  type RepeatRule,
  type Task,
  type TaskRepeat,
} from "@aurevo/core";
import { useState } from "react";
import { CheckField, Field, SelectField } from "@/components/fields";

const REPEAT_OPTIONS = [
  { value: "", label: "Não repete" },
  { value: "daily", label: "Todo dia" },
  { value: "weekly", label: "Toda semana" },
  { value: "monthly", label: "Todo mês" },
];
const INTERVAL_LABEL: Record<TaskRepeat, string> = {
  daily: "A cada quantos dias",
  weekly: "A cada quantas semanas",
  monthly: "A cada quantos meses",
};
/** A semana é mostrada de segunda a domingo. */
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

function DayPicker({ legend, selected }: { legend: string; selected: number[] }) {
  return (
    <fieldset>
      <legend className="font-semibold">{legend}</legend>
      <div className="mt-1 flex flex-wrap gap-1">
        {WEEK_ORDER.map((day) => (
          <label
            key={day}
            className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-full border border-line-strong px-3 font-semibold has-checked:border-brand has-checked:bg-brand has-checked:text-on-brand"
          >
            <input
              type="checkbox"
              name="weekday"
              value={day}
              defaultChecked={selected.includes(day)}
              className="sr-only"
            />
            {WEEKDAYS[day]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const chosenDays = (values: FormData) => values.getAll("weekday").map(Number);

interface TaskFieldsProps {
  task?: Task;
  /** Quem pode ser responsável: vazio em tarefa "Só você". */
  people?: Person[];
}

/** Data, repetição e responsável de uma tarefa. */
export function TaskFields({ task, people = [] }: TaskFieldsProps) {
  const [repeat, setRepeat] = useState<TaskRepeat | "">(task?.repeat ?? "");
  const [picked, setAssignee] = useState(task?.assignee ?? "");
  // Trocar quem vê muda a lista de pessoas: quem não está nela não conta.
  const assignee = people.some((p) => p.id === picked) ? picked : "";
  const [rotate, setRotate] = useState(Boolean(task?.rotation));
  const canRotate = Boolean(repeat && assignee && people.length > 1);

  return (
    <>
      <div className="flex flex-wrap gap-3">
        <div className="min-w-0 flex-1 basis-40">
          <Field
            label="Data (opcional)"
            type="date"
            name="day"
            defaultValue={task?.dueAt ? todayInSaoPaulo(new Date(task.dueAt)) : ""}
          />
        </div>
        <div className="min-w-0 flex-1 basis-40">
          <SelectField
            label="Repetir"
            name="repeat"
            options={REPEAT_OPTIONS}
            value={repeat}
            onChange={(e) => setRepeat(e.target.value as TaskRepeat | "")}
          />
        </div>
      </div>
      {repeat && (
        <>
          {repeat === "weekly" && (
            <DayPicker legend="Em quais dias (opcional)" selected={task?.weekdays ?? []} />
          )}
          <div className="flex flex-wrap gap-3">
            <div className="min-w-0 flex-1 basis-40">
              <Field
                label={INTERVAL_LABEL[repeat]}
                type="number"
                name="every"
                min={1}
                max={99}
                inputMode="numeric"
                defaultValue={task?.every ?? 1}
              />
            </div>
            <div className="min-w-0 flex-1 basis-40">
              <Field label="Repete até (opcional)" type="date" name="until" defaultValue={task?.until ?? ""} />
            </div>
          </div>
        </>
      )}
      {people.length > 0 && (
        <SelectField
          label={rotate && canRotate ? "Quem começa" : "Responsável"}
          name="assignee"
          options={[
            { value: "", label: "Ninguém em especial" },
            ...people.map((p) => ({ value: p.id, label: p.name })),
          ]}
          value={assignee}
          onChange={(e) => setAssignee(e.target.value)}
        />
      )}
      {canRotate && (
        <>
          <CheckField
            label="Revezar a cada repetição"
            name="rotate"
            checked={rotate}
            onChange={(e) => setRotate(e.target.checked)}
          />
          {rotate && (
            <fieldset>
              <legend className="font-semibold">Quem entra no rodízio</legend>
              <div className="flex flex-wrap gap-x-5">
                {people.map((p) => (
                  <CheckField
                    key={p.id}
                    label={p.name}
                    name="rotation"
                    value={p.id}
                    defaultChecked={task?.rotation ? task.rotation.includes(p.id) : true}
                  />
                ))}
              </div>
            </fieldset>
          )}
        </>
      )}
    </>
  );
}

/** Lê os campos de TaskFields; devolve a mensagem quando algo não fecha. */
export function readTask(values: FormData) {
  const repeat = String(values.get("repeat") ?? "") as TaskRepeat | "";
  // Uma repetida sem data começa hoje.
  const typed = String(values.get("day") ?? "") || (repeat ? todayInSaoPaulo() : "");
  if (typed && !dueAtFromDay(typed)) return { error: "Essa data não existe." };

  const every = repeat ? Number(values.get("every") || 1) : 1;
  if (!Number.isInteger(every) || every < 1 || every > 99) {
    return { error: "O intervalo vai de 1 a 99." };
  }
  const weekdays = repeat === "weekly" ? chosenDays(values) : [];
  const until = repeat ? String(values.get("until") ?? "") : "";
  const rule: RepeatRule | null = repeat ? { repeat, weekdays } : null;
  // Com dias escolhidos, a tarefa começa no primeiro deles.
  const day = typed && firstTaskDay(typed, rule);
  if (until && until < day) return { error: "A data final vem antes da primeira vez." };

  const assignee = String(values.get("assignee") ?? "");
  let rotation: string[] = [];
  if (repeat && assignee && values.get("rotate")) {
    rotation = values.getAll("rotation").map(String);
    if (rotation.length < 2) return { error: "O rodízio precisa de pelo menos duas pessoas." };
    if (!rotation.includes(assignee)) return { error: "Quem começa precisa estar no rodízio." };
  }

  return {
    dueAt: day ? dueAtFromDay(day) : null,
    ...(repeat ? { repeat } : {}),
    ...(every > 1 ? { every } : {}),
    ...(weekdays.length ? { weekdays } : {}),
    ...(until ? { until } : {}),
    ...(assignee ? { assignee } : {}),
    ...(rotation.length ? { rotation } : {}),
  };
}

type Frequency = "daily" | "weekdays" | "times";

/** RN-041: com que frequência o hábito vale. */
export function HabitFields({ habit }: { habit?: Habit }) {
  const [frequency, setFrequency] = useState<Frequency>(
    habit?.timesPerWeek ? "times" : habit?.weekdays ? "weekdays" : "daily",
  );
  return (
    <>
      <SelectField
        label="Frequência"
        name="frequency"
        options={[
          { value: "daily", label: "Todo dia" },
          { value: "weekdays", label: "Em dias da semana" },
          { value: "times", label: "Algumas vezes por semana" },
        ]}
        value={frequency}
        onChange={(e) => setFrequency(e.target.value as Frequency)}
      />
      {frequency === "weekdays" && (
        <DayPicker legend="Em quais dias" selected={habit?.weekdays ?? []} />
      )}
      {frequency === "times" && (
        <Field
          label="Quantas vezes por semana"
          type="number"
          name="times"
          min={1}
          max={6}
          inputMode="numeric"
          defaultValue={habit?.timesPerWeek ?? 3}
        />
      )}
    </>
  );
}

export function readHabit(values: FormData) {
  const frequency = values.get("frequency") as Frequency | null;
  if (frequency === "weekdays") {
    const habitDays = chosenDays(values);
    return habitDays.length ? { habitDays } : { error: "Escolha pelo menos um dia." };
  }
  if (frequency === "times") {
    const timesPerWeek = Number(values.get("times"));
    return Number.isInteger(timesPerWeek) && timesPerWeek >= 1 && timesPerWeek <= 6
      ? { timesPerWeek }
      : { error: "Escolha de 1 a 6 vezes por semana." };
  }
  return {};
}
