"use client";

import { verseOfDay } from "@aurevo/core";

/** O versículo do dia. Só aparece para quem ligou o devocional em Configurações. */
export function DevotionalCard({ today }: { today: string }) {
  const verse = verseOfDay(today);
  return (
    <section aria-label="Versículo do dia" className="sticky-note mb-4">
      <h2 className="text-[0.8125rem] font-semibold tracking-wide uppercase">Versículo do dia</h2>
      <blockquote className="mt-1 font-display text-xl leading-7 break-words">“{verse.text}”</blockquote>
      <p className="mt-1 font-semibold">{verse.ref}</p>
    </section>
  );
}
