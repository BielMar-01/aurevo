"use client";

/** Pedaços de formulário que tarefas e hábitos têm em comum: dias, parte do dia, área, lembrete e pausa. */
import { DAY_PERIODS, DAY_PERIOD_KEYS, isDayPeriod, WEEKDAYS, type DayPeriod } from "@aurevo/core";
import { Field, SelectField } from "@/components/fields";
import { useDayPeriods } from "@/lib/offline/use-day-periods";

export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

export function DayPicker({ legend, selected }: { legend: string; selected: number[] }) {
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

export const chosenDays = (values: FormData) => values.getAll("weekday").map(Number);

/**
 * O período do dia, quando a pessoa escolheu separar por períodos. Com a opção desligada o campo
 * some, mas o que já estava escolhido é mantido para a edição não apagá-lo sem querer.
 */
export function PeriodField({ value, timed }: { value?: DayPeriod | null; timed?: boolean }) {
  const on = useDayPeriods();
  if (!on) return value ? <input type="hidden" name="period" value={value} /> : null;
  return (
    <SelectField
      label="Período do dia"
      name="period"
      defaultValue={value ?? ""}
      options={[
        { value: "", label: timed ? "Pelo horário, se tiver" : "Sem período" },
        ...DAY_PERIOD_KEYS.map((key) => ({ value: key, label: `${DAY_PERIODS[key].label} (${DAY_PERIODS[key].hint})` })),
      ]}
    />
  );
}

/** Pessoal ou Trabalho: a mesma escolha vale para filtrar em Hoje, Tarefas e Hábitos. */
export function AreaField({ value }: { value?: "work" | null }) {
  return (
    <SelectField
      label="Área"
      name="area"
      defaultValue={value === "work" ? "work" : ""}
      options={[
        { value: "", label: "Pessoal" },
        { value: "work", label: "Trabalho" },
      ]}
    />
  );
}

export const readArea = (values: FormData) => (values.get("area") === "work" ? { area: "work" as const } : {});

/** O horário do lembrete de um hábito: com os avisos ligados, chega um aviso nessa hora. */
export function ReminderField({ value }: { value?: string | null }) {
  return (
    <div>
      <Field label="Lembrar às (opcional)" type="time" name="reminder" defaultValue={value ?? ""} />
      <p className="mt-1 text-[0.8125rem] text-ink-muted">
        Com os{" "}
        <a href="/avisos" className="font-semibold text-brand underline">
          avisos ativados
        </a>
        , chega um lembrete nesse horário, nos dias em que o hábito vale e ainda não foi marcado.
      </p>
    </div>
  );
}

/** Pausa do hábito (férias, doença): nesses dias ele não vale e a sequência não quebra. */
export function PauseField({ value }: { value?: { from: string; to: string } | null }) {
  return (
    <fieldset className="grid gap-2">
      <legend className="text-sm font-semibold text-ink">Pausar o hábito (opcional)</legend>
      <div className="grid grid-cols-2 gap-3">
        <Field label="De" type="date" name="pause_from" defaultValue={value?.from ?? ""} />
        <Field label="Até" type="date" name="pause_to" defaultValue={value?.to ?? ""} />
      </div>
      <p className="text-[0.8125rem] text-ink-muted">
        Nesses dias o hábito some de Hoje, não avisa e a sequência continua de onde parou.
      </p>
    </fieldset>
  );
}

/** O período escolhido no formulário, no formato das operações. */
export const readPeriod = (values: FormData) => {
  const period = values.get("period");
  return isDayPeriod(period) ? { period } : {};
};
