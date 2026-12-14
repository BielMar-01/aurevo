"use client";

import { COUPLE_PART_LABEL, COUPLE_PARTS, coupleDayDone, coupleDayOf, marksOn, type CoupleMark, type CouplePart } from "@aurevo/core";
import { Check, Heart } from "lucide-react";
import { enqueue } from "@/lib/offline/store";
import { offerUndo } from "@/lib/undo";

interface Props {
  today: string;
  spaceId: string;
  mine: CoupleMark[];
  partner: CoupleMark[];
  /** Null enquanto a outra pessoa não entrou no Casal. */
  partnerName: string | null;
}

/**
 * O Dia do casal: uma frase, uma pergunta e uma tarefa, iguais para os dois e diferentes a cada dia.
 * Cada pessoa marca por si; a outra vê se já marcou. Só existe para quem está num espaço de Casal.
 * Quando a pessoa marca as três partes, o cartão some só para ela; o histórico fica em Espaços.
 */
export function CoupleDayCard({ today, spaceId, mine, partner, partnerName }: Props) {
  const content = coupleDayOf(spaceId, today);
  const myDone = marksOn(mine, today);
  const partnerDone = marksOn(partner, today);
  if (coupleDayDone(mine, today)) return null;
  const text: Record<CouplePart, string> = { phrase: content.phrase, question: content.question, task: content.task };

  return (
    <section aria-label="Dia do casal" className="card mb-4">
      <h2 className="flex items-center gap-2 font-display text-2xl font-semibold">
        <Heart aria-hidden className="size-6 text-space-couple" />
        Dia do casal
      </h2>
      <ul className="ruled mt-2">
        {COUPLE_PARTS.map((part) => {
          const done = myDone.includes(part);
          return (
            <li key={part} className="py-3">
              <p className="text-[0.8125rem] font-semibold text-ink-muted">{COUPLE_PART_LABEL[part]}</p>
              <p className="mt-1 text-[1.0625rem] break-words">{text[part]}</p>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  aria-pressed={done}
                  aria-label={`${done ? "Desmarcar" : "Marcar como feito"}: ${COUPLE_PART_LABEL[part]}`}
                  onClick={() => {
                    const send = (value: boolean) =>
                      void enqueue({
                        id: crypto.randomUUID(),
                        itemId: spaceId,
                        type: "setCoupleDay",
                        day: today,
                        part,
                        done: value,
                      });
                    send(!done);
                    // A terceira parte esconde o cartão: "Desfazer" o traz de volta.
                    if (!done && myDone.length === COUPLE_PARTS.length - 1) {
                      offerUndo("Dia do casal feito. O histórico está em Espaços.", () => send(false));
                    }
                  }}
                  className={`inline-flex min-h-11 items-center gap-2 rounded-full px-4 font-semibold ${
                    done ? "bg-brand text-on-brand" : "border border-line-strong bg-surface-200"
                  }`}
                >
                  <Check aria-hidden className="size-5" />
                  {done ? "Feito por você" : "Marcar como feito"}
                </button>
                {partnerName && (
                  <span className="text-[0.8125rem] text-ink-muted" aria-live="polite">
                    {partnerDone.includes(part) ? `${partnerName} já fez` : `${partnerName} ainda não fez`}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="text-[0.8125rem] text-ink-muted">Os dois veem o mesmo. Cada um marca o seu.</p>
    </section>
  );
}
