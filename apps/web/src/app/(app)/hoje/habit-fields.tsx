"use client";

/** O formulário de um hábito (e da meta) e a leitura dos seus campos. */
import {
  daysBetween,
  dueAtFromDay,
  MAX_PAUSE_DAYS,
  MAX_TRACKER_DAYS,
  TIME_PATTERN,
  todayInSaoPaulo,
  type Habit,
} from "@aurevo/core";
import { useState } from "react";
import { Field, SelectField } from "@/components/fields";
import {
  DayPicker,
  chosenDays,
  PeriodField,
  AreaField,
  readArea,
  ReminderField,
  PauseField,
  readPeriod,
} from "./field-parts";

type Frequency = "daily" | "weekdays" | "times";

/** Meta com quantidade e período, como "156 capítulos de 01/01 a 31/12". */
function TrackerFields({ habit, shared }: { habit?: Habit; shared: boolean }) {
  const tracker = habit?.tracker;
  return (
    <>
      <div className="flex flex-wrap gap-3">
        <div className="min-w-0 flex-1 basis-32">
          <Field
            label="Meta (quantidade)"
            type="number"
            name="target"
            min={1}
            max={100000}
            inputMode="numeric"
            placeholder="156"
            defaultValue={tracker?.target ?? ""}
            required
          />
        </div>
        <div className="min-w-0 flex-1 basis-40">
          <Field
            label="O que você conta (opcional)"
            name="unit"
            maxLength={20}
            placeholder="capítulos"
            autoComplete="off"
            defaultValue={tracker?.unit ?? ""}
          />
        </div>
      </div>
      <div className="flex flex-wrap gap-3">
        <div className="min-w-0 flex-1 basis-40">
          <Field
            label="Começa em"
            type="date"
            name="start"
            defaultValue={tracker?.start ?? todayInSaoPaulo()}
            required
          />
        </div>
        <div className="min-w-0 flex-1 basis-40">
          <Field label="Termina em" type="date" name="end" defaultValue={tracker?.end ?? ""} required />
        </div>
      </div>
      {shared && (
        <SelectField
          label="Como contar entre as pessoas"
          name="mode"
          defaultValue={tracker?.mode ?? "each"}
          options={[
            { value: "each", label: "Cada pessoa tem a sua meta" },
            { value: "joint", label: "Meta em conjunto (tudo soma)" },
          ]}
        />
      )}
    </>
  );
}

/** Como acompanhar: marcar o dia (RN-041) ou juntar uma quantidade até uma data. */
export function HabitFields({ habit, shared = false }: { habit?: Habit; shared?: boolean }) {
  const [style, setStyle] = useState(habit?.tracker ? "tracker" : "check");
  const [frequency, setFrequency] = useState<Frequency>(
    habit?.timesPerWeek ? "times" : habit?.weekdays ? "weekdays" : "daily",
  );
  const choice = (
    <SelectField
      label="Como acompanhar"
      name="style"
      options={[
        { value: "check", label: "Marcar o dia" },
        { value: "tracker", label: "Meta com quantidade e prazo" },
      ]}
      value={style}
      onChange={(e) => setStyle(e.target.value)}
    />
  );
  if (style === "tracker") {
    return (
      <>
        {choice}
        <PeriodField value={habit?.period} />
        <AreaField value={habit?.area} />
        <ReminderField value={habit?.reminder} />
        <TrackerFields habit={habit} shared={shared} />
      </>
    );
  }
  return (
    <>
      {choice}
      <PeriodField value={habit?.period} />
      <AreaField value={habit?.area} />
      <ReminderField value={habit?.reminder} />
      <PauseField value={habit?.pause} />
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

function readTracker(values: FormData) {
  const target = Number(values.get("target"));
  if (!Number.isInteger(target) || target < 1 || target > 100000) {
    return { error: "A meta é um número inteiro, de 1 a 100000." };
  }
  const start = String(values.get("start") ?? "");
  const end = String(values.get("end") ?? "");
  if (!dueAtFromDay(start) || !dueAtFromDay(end)) return { error: "Escolha o começo e o fim." };
  if (end < start) return { error: "O fim vem antes do começo." };
  if (daysBetween(start, end) > MAX_TRACKER_DAYS) return { error: "A meta vai até três anos." };
  const unit = String(values.get("unit") ?? "").trim();
  return {
    tracker: {
      target,
      start,
      end,
      mode: values.get("mode") === "joint" ? ("joint" as const) : ("each" as const),
      ...(unit ? { unit } : {}),
    },
  };
}

export function readHabit(values: FormData) {
  const goal = readHabitGoal(values);
  if ("error" in goal) return goal;
  // Alguns navegadores mandam os segundos.
  const reminder = String(values.get("reminder") ?? "").slice(0, 5);
  if (reminder && !TIME_PATTERN.test(reminder)) return { error: "Escreva o horário assim: 07:30." };
  const from = String(values.get("pause_from") ?? "");
  const to = String(values.get("pause_to") ?? "");
  if (Boolean(from) !== Boolean(to)) return { error: "Para pausar, escolha o primeiro e o último dia." };
  if (from && to < from) return { error: "O fim da pausa vem antes do começo." };
  if (from && daysBetween(from, to) > MAX_PAUSE_DAYS) return { error: `A pausa pode durar até ${MAX_PAUSE_DAYS} dias.` };
  return { ...goal, ...readPeriod(values), ...readArea(values), ...(reminder ? { reminder } : {}), ...(from ? { pause: { from, to } } : {}) };
}

function readHabitGoal(values: FormData) {
  if (values.get("style") === "tracker") return readTracker(values);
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
