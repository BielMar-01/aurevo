"use client";

import {
  answerOn,
  cleanAnswer,
  COUPLE_PART_LABEL,
  COUPLE_PARTS,
  coupleDayDone,
  coupleDayOf,
  marksOn,
  MAX_COUPLE_ANSWER,
  type CoupleAnswer,
  type CoupleMark,
  type CouplePart,
} from "@aurevo/core";
import { Check, Heart } from "lucide-react";
import { useState } from "react";
import { GrowingText } from "@/components/growing-text";
import { enqueue } from "@/lib/offline/store";
import { offerUndo } from "@/lib/undo";

interface Props {
  today: string;
  spaceId: string;
  mine: CoupleMark[];
  partner: CoupleMark[];
  /** O que cada um escreveu (RN-213). A do outro só vem depois que a própria foi escrita. */
  answers?: CoupleAnswer[];
  /** Null enquanto a outra pessoa não entrou no Casal. */
  partnerName: string | null;
}

const sendAnswer = (spaceId: string, day: string, answer: string | null) =>
  enqueue({ id: crypto.randomUUID(), itemId: spaceId, type: "setCoupleAnswer", day, answer });

/**
 * O Dia do casal: uma frase, uma pergunta e uma tarefa, iguais para os dois e diferentes a cada dia.
 * Cada pessoa marca por si; a outra vê se já marcou. Só existe para quem está num espaço de Casal.
 * A pergunta aceita uma resposta escrita, opcional: a do outro só aparece depois que você escreve a sua.
 * Quando a pessoa marca as três partes, o cartão some só para ela; o histórico fica em Espaços.
 */
export function CoupleDayCard({ today, spaceId, mine, partner, answers, partnerName }: Props) {
  const content = coupleDayOf(spaceId, today);
  const myDone = marksOn(mine, today);
  const partnerDone = marksOn(partner, today);
  const saved = answerOn(answers, today);
  const [draft, setDraft] = useState(saved?.mine ?? "");
  const [stored, setStored] = useState<string | null>(null);
  if (coupleDayDone(mine, today)) return null;
  const text: Record<CouplePart, string> = { phrase: content.phrase, question: content.question, task: content.task };
  // O que está guardado (ou acabou de ser salvo, antes de a tela atualizar) e o que está no campo.
  const current = stored ?? saved?.mine ?? null;
  const dirty = cleanAnswer(draft) !== cleanAnswer(current);

  async function saveAnswer() {
    const answer = cleanAnswer(draft);
    if (await sendAnswer(spaceId, today, answer)) setStored(answer ?? "");
  }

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
              {part === "question" && (
                <div className="mt-2 flex flex-col gap-2">
                  <label className="flex flex-col gap-1 text-[0.8125rem] font-semibold text-ink-muted">
                    Sua resposta (opcional)
                    <GrowingText
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                      maxLength={MAX_COUPLE_ANSWER}
                      minRows={2}
                      placeholder="Escreva se quiser. Só vocês dois leem."
                      className="text-ink"
                    />
                  </label>
                  {dirty && (
                    <button type="button" className="button-ghost self-start" onClick={() => void saveAnswer()}>
                      Salvar resposta
                    </button>
                  )}
                  {partnerName && (
                    <p className="text-[0.8125rem] text-ink-muted" aria-live="polite">
                      {saved?.partner ? (
                        <>
                          <span className="font-semibold">{partnerName} respondeu:</span>{" "}
                          <span className="break-words whitespace-pre-wrap text-ink">{saved.partner}</span>
                        </>
                      ) : cleanAnswer(current) ? (
                        `A resposta de ${partnerName} aparece aqui quando ela escrever.`
                      ) : (
                        `A resposta de ${partnerName} aparece depois que você escrever a sua.`
                      )}
                    </p>
                  )}
                </div>
              )}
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
                    // Marcar a pergunta já leva o que foi escrito e ainda não salvo.
                    if (part === "question" && !done && dirty) void saveAnswer();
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
