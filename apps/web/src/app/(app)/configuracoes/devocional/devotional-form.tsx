"use client";

import { ActionForm } from "@/components/action-form";
import { rememberDevotional } from "@/lib/offline/store";
import { saveDevotional } from "../actions";

/** Duas escolhas claras, e a primeira é o padrão. */
export function DevotionalForm({ on }: { on: boolean }) {
  return (
    <ActionForm
      submitLabel="Salvar"
      successMessage="Escolha salva."
      action={async (form) => {
        const result = await saveDevotional(form);
        // Hoje abre com o que está no aparelho: a escolha vale já, antes da próxima sincronização.
        if (!result.error) await rememberDevotional(form.get("devotional") === "on");
        return result;
      }}
    >
      <fieldset key={String(on)} className="flex flex-col gap-1">
        <legend className="sr-only">Mini devocional</legend>
        <label className="flex min-h-11 items-start gap-3">
          <input type="radio" name="devotional" value="off" defaultChecked={!on} className="mt-1 size-5 accent-[var(--brand)]" />
          <span>
            <span className="block font-semibold">Desligado (padrão)</span>
            <span className="text-[0.8125rem] text-ink-muted">Nada do devocional aparece no app.</span>
          </span>
        </label>
        <label className="flex min-h-11 items-start gap-3">
          <input type="radio" name="devotional" value="on" defaultChecked={on} className="mt-1 size-5 accent-[var(--brand)]" />
          <span>
            <span className="block font-semibold">Ligado</span>
            <span className="text-[0.8125rem] text-ink-muted">Um versículo da Bíblia por dia, em Hoje.</span>
          </span>
        </label>
      </fieldset>
    </ActionForm>
  );
}
