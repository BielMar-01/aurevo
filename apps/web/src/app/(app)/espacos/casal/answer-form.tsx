"use client";

import { MAX_COUPLE_ANSWER } from "@aurevo/core";
import { ActionForm } from "@/components/action-form";
import { GrowingText } from "@/components/growing-text";
import { saveCoupleAnswer } from "./actions";

/** Escrever ou mudar a própria resposta de um dia recente, pelo histórico. Só com internet. */
export function AnswerForm({ space, day, current }: { space: string; day: string; current: string | null }) {
  return (
    <ActionForm
      action={saveCoupleAnswer}
      submitLabel={current ? "Salvar mudança" : "Salvar resposta"}
      successMessage="Resposta salva."
      className="mt-2 flex flex-col gap-2"
    >
      <input type="hidden" name="space" value={space} />
      <input type="hidden" name="day" value={day} />
      <label className="flex flex-col gap-1 text-[0.8125rem] font-semibold text-ink-muted">
        {current ? "Sua resposta" : "Responder agora"}
        <GrowingText
          name="answer"
          defaultValue={current ?? ""}
          maxLength={MAX_COUPLE_ANSWER}
          minRows={2}
          placeholder="Apagar o texto apaga a resposta."
          className="text-ink"
        />
      </label>
    </ActionForm>
  );
}
