"use client";

import { Heading } from "@/components/ui";
import {
  DAY_PERIOD_KEYS,
  DAY_PERIODS,
  dueAtFromDay,
  firstTaskDay,
  MAX_ROUTINE_TASKS,
  parseRoutineLines,
  ROUTINE_DAY_KEYS,
  ROUTINE_DAYS,
  ROUTINE_PRESETS,
  todayInSaoPaulo,
  type DayPeriod,
  type RepeatRule,
  type RoutineDays,
} from "@aurevo/core";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { SelectField } from "@/components/fields";
import { useDayPeriods } from "@/lib/offline/use-day-periods";
import { useOfflineData } from "@/lib/offline/use-offline-data";
import { SyncBanner } from "../../hoje/sync-banner";
import { enqueue } from "@/lib/offline/store";
import { notify } from "@/lib/undo";

/**
 * Cria de uma vez as tarefas de uma parte do dia, todas repetidas. Cada uma é uma tarefa comum:
 * depois dá para editar, adiar ou excluir uma por uma.
 */
export function RoutineBuilder({ userId }: { userId: string }) {
  const router = useRouter();
  // Liga este aparelho à conta: é daqui que a fila de envio sabe de quem são as tarefas.
  const { banner } = useOfflineData(userId);
  const periodsOn = useDayPeriods();
  const [period, setPeriod] = useState<DayPeriod>("morning");
  const [days, setDays] = useState<RoutineDays>("all");
  const [text, setText] = useState(ROUTINE_PRESETS.morning.lines.join("\n"));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const titles = parseRoutineLines(text);

  function choose(next: DayPeriod) {
    // Trocar a parte do dia traz o modelo dela, a não ser que a pessoa já tenha escrito o dela.
    const untouched = text === ROUTINE_PRESETS[period].lines.join("\n");
    setPeriod(next);
    if (untouched) setText(ROUTINE_PRESETS[next].lines.join("\n"));
  }

  async function create() {
    if (busy || titles.length === 0) return;
    setBusy(true);
    setError(undefined);
    const weekdays = ROUTINE_DAYS[days].weekdays;
    const rule: RepeatRule = weekdays ? { repeat: "weekly", weekdays: [...weekdays] } : { repeat: "daily" };
    const first = firstTaskDay(todayInSaoPaulo(), rule);
    const dueAt = dueAtFromDay(first)!;
    const now = new Date().toISOString();
    for (const title of titles) {
      const queued = await enqueue({
        id: crypto.randomUUID(),
        itemId: crypto.randomUUID(),
        type: "create",
        kind: "task",
        title,
        dueAt,
        createdAt: now,
        repeat: rule.repeat,
        ...(weekdays ? { weekdays: [...weekdays] } : {}),
        period,
      });
      if (!queued) {
        setBusy(false);
        setError("Não consegui guardar neste aparelho. Libere espaço e tente de novo.");
        return;
      }
    }
    notify(`${titles.length} ${titles.length === 1 ? "tarefa criada" : "tarefas criadas"}: ${ROUTINE_PRESETS[period].name.toLowerCase()}.`);
    router.push("/tarefas");
  }

  return (
    <section aria-label="Montar uma rotina" className="mx-auto flex max-w-2xl flex-col gap-3">
      <SyncBanner {...banner} />
      <div className="card flex flex-col gap-3">
        <Heading level={2}>Montar uma rotina</Heading>
        <p className="text-ink-muted">
          Escolha a parte do dia e o que costuma fazer nela. A Aurevo cria uma tarefa para cada linha,
          todas repetidas, e você ajusta cada uma depois.
        </p>
        <SelectField
          label="Parte do dia"
          name="period"
          value={period}
          onChange={(event) => choose(event.target.value as DayPeriod)}
          options={DAY_PERIOD_KEYS.map((key) => ({ value: key, label: `${DAY_PERIODS[key].label} (${DAY_PERIODS[key].hint})` }))}
        />
        <SelectField
          label="Em quais dias"
          name="days"
          value={days}
          onChange={(event) => setDays(event.target.value as RoutineDays)}
          options={ROUTINE_DAY_KEYS.map((key) => ({ value: key, label: ROUTINE_DAYS[key].label }))}
        />
        <label className="flex flex-col gap-1 font-semibold">
          O que entra na rotina
          <textarea
            name="lines"
            rows={6}
            value={text}
            onChange={(event) => setText(event.target.value)}
            className="field font-normal"
          />
        </label>
        <p className="text-[0.8125rem] text-ink-muted">
          Uma tarefa por linha, até {MAX_ROUTINE_TASKS}. {titles.length} {titles.length === 1 ? "tarefa" : "tarefas"} para criar.
        </p>
        {!periodsOn && (
          <p className="rounded-md bg-info-soft p-3 text-[0.8125rem] text-info">
            Para ver as tarefas separadas em manhã, tarde e noite, ligue em{" "}
            <a href="/configuracoes/periodos" className="font-semibold underline">
              Configurações → Períodos do dia
            </a>
            . As tarefas são criadas do mesmo jeito.
          </p>
        )}
        {error && (
          <p role="alert" className="font-semibold text-negative">
            {error}
          </p>
        )}
        <button type="button" className="button-primary" disabled={busy || titles.length === 0} onClick={() => void create()}>
          {busy ? "Criando…" : "Criar a rotina"}
        </button>
      </div>
    </section>
  );
}
