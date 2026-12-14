"use client";

import {
  DAY_PERIODS,
  DAY_PERIOD_KEYS,
  daysBetween,
  dueAtFromDay,
  firstTaskDay,
  isDayPeriod,
  MAX_PAUSE_DAYS,
  MAX_STEP_LENGTH,
  MAX_STEPS,
  MAX_TAG_LENGTH,
  buildSteps,
  newStepId,
  parseTags,
  stepsText,
  type TaskStep,
  MAX_TRACKER_DAYS,
  TIME_PATTERN,
  todayInSaoPaulo,
  WEEKDAYS,
  type DayPeriod,
  type Habit,
  type Person,
  type RepeatRule,
  type Task,
  type TaskRepeat,
} from "@aurevo/core";
import { useState } from "react";
import { CheckField, Field, SelectField } from "@/components/fields";
import { GrowingText } from "@/components/growing-text";
import { useDayPeriods } from "@/lib/offline/use-day-periods";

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

/**
 * O período do dia, quando a pessoa escolheu separar por períodos. Com a opção desligada o campo
 * some, mas o que já estava escolhido é mantido para a edição não apagá-lo sem querer.
 */
function PeriodField({ value, timed }: { value?: DayPeriod | null; timed?: boolean }) {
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
function AreaField({ value }: { value?: "work" | null }) {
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

const readArea = (values: FormData) => (values.get("area") === "work" ? { area: "work" as const } : {});

/** O horário do lembrete de um hábito: com os avisos ligados, chega um aviso nessa hora. */
function ReminderField({ value }: { value?: string | null }) {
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
function PauseField({ value }: { value?: { from: string; to: string } | null }) {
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
const readPeriod = (values: FormData) => {
  const period = values.get("period");
  return isDayPeriod(period) ? { period } : {};
};

/** Etiquetas (separadas por vírgula) e etapas (uma por linha) de uma tarefa. */
function ExtrasFields({ task, repeating }: { task?: Task; repeating: boolean }) {
  return (
    <>
      <div>
        <Field
          label="Etiquetas (opcional)"
          name="tags"
          maxLength={120}
          placeholder="casa, saúde"
          autoComplete="off"
          defaultValue={(task?.tags ?? []).join(", ")}
        />
        <p className="mt-1 text-[0.8125rem] text-ink-muted">
          Até 5, separadas por vírgula, com até {MAX_TAG_LENGTH} letras. Servem para filtrar as tarefas.
        </p>
      </div>
      {repeating ? (
        <p className="text-[0.8125rem] text-ink-muted">
          Etapas não combinam com tarefa que se repete: a próxima vez já viria com as etapas marcadas.
        </p>
      ) : (
        <div>
          <label className="flex flex-col gap-1 font-semibold">
            Etapas (opcional)
            <GrowingText
              name="steps"
              minRows={3}
              placeholder={"Comprar a tinta"+String.fromCharCode(10)+"Lixar a parede"}
              defaultValue={stepsText(task?.steps)}
            />
          </label>
          {/* O que já estava feito continua feito, se a linha não mudar. */}
          <input type="hidden" name="steps_before" value={JSON.stringify(task?.steps ?? [])} />
          <p className="mt-1 text-[0.8125rem] text-ink-muted">
            Uma por linha, até {MAX_STEPS} etapas de {MAX_STEP_LENGTH} letras.
          </p>
        </div>
      )}
    </>
  );
}

interface TaskFieldsProps {
  task?: Task;
  /** Quem pode ser responsável: vazio em tarefa "Só você". */
  people?: Person[];
  /** Dia já preenchido numa tarefa nova (AAAA-MM-DD). */
  defaultDay?: string;
}

/** Data, repetição e responsável de uma tarefa. */
export function TaskFields({ task, people = [], defaultDay }: TaskFieldsProps) {
  const [repeat, setRepeat] = useState<TaskRepeat | "">(task?.repeat ?? "");
  const [picked, setAssignee] = useState(task?.assignee ?? "");
  // Trocar quem vê muda a lista de pessoas: quem não está nela não conta.
  const assignee = people.some((p) => p.id === picked) ? picked : "";
  const [rotate, setRotate] = useState(Boolean(task?.rotation));
  const [timed, setTimed] = useState(Boolean(task?.time));
  const canRotate = Boolean(repeat && assignee && people.length > 1);

  return (
    <>
      <div className="flex flex-wrap gap-3">
        <div className="min-w-0 flex-1 basis-40">
          <Field
            label="Data (opcional)"
            type="date"
            name="day"
            defaultValue={task?.dueAt ? todayInSaoPaulo(new Date(task.dueAt)) : (defaultDay ?? "")}
          />
        </div>
        <div className="min-w-0 flex-1 basis-32">
          <Field
            label="Horário (opcional)"
            type="time"
            name="time"
            defaultValue={task?.time ?? ""}
            onChange={(e) => setTimed(Boolean(e.target.value))}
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
      <PeriodField value={task?.period} timed />
      <AreaField value={task?.area} />
      <ExtrasFields task={task} repeating={Boolean(repeat)} />
      {timed && (
        <p className="text-[0.8125rem] text-ink-muted">
          Com os{" "}
          <a href="/avisos" className="font-semibold text-brand underline">
            avisos ativados
          </a>
          , um lembrete chega nesse horário. Sem data, vale hoje.
        </p>
      )}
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
  // Alguns navegadores mandam os segundos.
  const time = String(values.get("time") ?? "").slice(0, 5);
  if (time && !TIME_PATTERN.test(time)) return { error: "Escreva o horário assim: 15:00." };
  // Uma repetida ou com horário, sem data, começa hoje.
  const typed = String(values.get("day") ?? "") || (repeat || time ? todayInSaoPaulo() : "");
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

  const tags = parseTags(String(values.get("tags") ?? ""));
  const stepLines = repeat ? "" : String(values.get("steps") ?? "");
  const steps = buildSteps(stepLines, readStepsBefore(values), newStepId);

  const assignee = String(values.get("assignee") ?? "");
  let rotation: string[] = [];
  if (repeat && assignee && values.get("rotate")) {
    rotation = values.getAll("rotation").map(String);
    if (rotation.length < 2) return { error: "O rodízio precisa de pelo menos duas pessoas." };
    if (!rotation.includes(assignee)) return { error: "Quem começa precisa estar no rodízio." };
  }

  return {
    dueAt: day ? dueAtFromDay(day, time || null) : null,
    ...(time ? { time } : {}),
    ...(repeat ? { repeat } : {}),
    ...(every > 1 ? { every } : {}),
    ...(weekdays.length ? { weekdays } : {}),
    ...(until ? { until } : {}),
    ...(assignee ? { assignee } : {}),
    ...(rotation.length ? { rotation } : {}),
    ...(tags.length ? { tags } : {}),
    ...(steps.length ? { steps } : {}),
    ...readPeriod(values),
    ...readArea(values),
  };
}

/** As etapas que a tarefa tinha ao abrir o formulário; o que vier torto é ignorado. */
function readStepsBefore(values: FormData): TaskStep[] {
  try {
    const parsed: unknown = JSON.parse(String(values.get("steps_before") ?? "[]"));
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (s): s is TaskStep =>
        Boolean(s) && typeof s.id === "string" && typeof s.title === "string" && typeof s.done === "boolean",
    );
  } catch {
    return [];
  }
}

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
