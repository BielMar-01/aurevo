"use client";

import { ActionForm } from "@/components/action-form";
import { rememberDayPeriods } from "@/lib/offline/store";
import { saveDayPeriods } from "../actions";

/** Duas escolhas claras, e a primeira é o jeito de sempre. */
export function PeriodsForm({ on }: { on: boolean }) {
  return (
    <ActionForm
      submitLabel="Salvar"
      successMessage="Escolha salva."
      action={async (form) => {
        const result = await saveDayPeriods(form);
        // Hoje abre com o que está no aparelho: a escolha vale já, antes da próxima sincronização.
        if (!result.error) await rememberDayPeriods(form.get("dayPeriods") === "on");
        return result;
      }}
    >
      <fieldset key={String(on)} className="flex flex-col gap-1">
        <legend className="sr-only">Como mostrar tarefas e hábitos</legend>
        <label className="flex min-h-11 items-start gap-3">
          <input type="radio" name="dayPeriods" value="off" defaultChecked={!on} className="mt-1 size-5 accent-[var(--brand)]" />
          <span>
            <span className="block font-semibold">Do jeito de sempre (padrão)</span>
            <span className="text-[0.8125rem] text-ink-muted">Uma lista só, sem separar por período.</span>
          </span>
        </label>
        <label className="flex min-h-11 items-start gap-3">
          <input type="radio" name="dayPeriods" value="on" defaultChecked={on} className="mt-1 size-5 accent-[var(--brand)]" />
          <span>
            <span className="block font-semibold">Separar por manhã, tarde e noite</span>
            <span className="text-[0.8125rem] text-ink-muted">Cada coisa fica no período em que você quer fazê-la.</span>
          </span>
        </label>
      </fieldset>
    </ActionForm>
  );
}
