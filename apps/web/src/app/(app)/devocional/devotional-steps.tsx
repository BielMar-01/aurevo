"use client";

import { useState } from "react";
import { useBrowser } from "@/components/journal-editor";
import { Heading, Progress } from "@/components/ui";

const STEPS = ["Leitura", "Reflexão", "Oração"] as const;
const key = (day: string) => `aurevo-devotional-steps:${day}`;

function stored(day: string): boolean[] {
  try {
    const raw = JSON.parse(localStorage.getItem(key(day)) ?? "[]") as unknown;
    return STEPS.map((_, i) => Array.isArray(raw) && raw[i] === true);
  } catch {
    return STEPS.map(() => false);
  }
}

/**
 * Os três passos do dia (Leitura, Reflexão, Oração), do Aurevo-Lab. Ficam só neste aparelho: são um
 * guia, e quem conta para a ofensiva continua sendo "Marcar como feito hoje". A Reflexão vale
 * sozinha quando há texto escrito hoje.
 */
export function DevotionalSteps({ day, reflected }: { day: string; reflected: boolean }) {
  const browser = useBrowser();
  return <Steps key={String(browser)} day={day} reflected={reflected} initial={browser ? stored(day) : STEPS.map(() => false)} />;
}

function Steps({ day, reflected, initial }: { day: string; reflected: boolean; initial: boolean[] }) {
  const [done, setDone] = useState(initial);
  const shown = done.map((value, i) => value || (i === 1 && reflected));

  const toggle = (index: number, checked: boolean) => {
    const next = done.map((value, i) => (i === index ? checked : value));
    setDone(next);
    try {
      localStorage.setItem(key(day), JSON.stringify(next));
    } catch {
      // Sem armazenamento, o passo vale só até sair da tela.
    }
  };

  return (
    <section aria-labelledby="passos" className="card mt-4">
      <Heading level={2} id="passos">
        Meus passos de hoje
      </Heading>
      <ul className="ruled mt-1">
        {STEPS.map((step, i) => (
          <li key={step}>
            <label className="flex min-h-11 items-center gap-3 font-semibold">
              <input
                type="checkbox"
                className="size-5 accent-brand"
                checked={shown[i]}
                disabled={i === 1 && reflected}
                onChange={(event) => toggle(i, event.target.checked)}
              />
              {step}
              {i === 1 && reflected && <span className="text-[0.8125rem] font-normal text-ink-muted">(você escreveu hoje)</span>}
            </label>
          </li>
        ))}
      </ul>
      <Progress value={shown.filter(Boolean).length} max={STEPS.length} label="Passos do devocional concluídos" className="mt-2" />
      <p className="mt-2 text-[0.8125rem] text-ink-muted">Os passos ficam neste aparelho. Para a ofensiva, marque “Feito hoje”.</p>
    </section>
  );
}
