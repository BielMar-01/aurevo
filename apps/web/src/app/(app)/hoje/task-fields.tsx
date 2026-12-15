"use client";

/** O formulário de uma tarefa e a leitura dos seus campos. */
import {
  dueAtFromDay,
  firstTaskDay,
  MAX_STEP_LENGTH,
  MAX_STEPS,
  MAX_TAG_LENGTH,
  buildSteps,
  newStepId,
  parseTags,
  stepsText,
  type TaskStep,
  TIME_PATTERN,
  todayInSaoPaulo,
  type Person,
  type RepeatRule,
  type Task,
  type TaskRepeat,
} from "@aurevo/core";
import { useState } from "react";
import { CheckField, Field, SelectField } from "@/components/fields";
import { GrowingText } from "@/components/growing-text";
import { DayPicker, chosenDays, PeriodField, AreaField, readArea, readPeriod } from "./field-parts";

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
