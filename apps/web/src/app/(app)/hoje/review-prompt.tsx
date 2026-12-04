"use client";

import { reviewDue } from "@aurevo/core";
import { ChevronRight } from "lucide-react";
import { useLocalValue } from "@/lib/local-value";

/** No domingo e na segunda, convida para a revisão da semana, uma vez. */
export function ReviewPrompt({ today }: { today: string }) {
  const [last] = useLocalValue("aurevo-revisao");
  if (!reviewDue(today, last)) return null;
  return (
    // Navegação completa: sem rede, o service worker entrega a tela guardada.
    <a href="/resumo/revisao" className="sticky-note mb-4 flex items-center justify-between gap-3">
      <span>
        <span className="block font-display text-2xl font-semibold">Hora de revisar a semana</span>
        <span className="font-display text-lg">Quatro passos rápidos para fechar uma semana e abrir outra.</span>
      </span>
      <ChevronRight aria-hidden className="size-6 shrink-0" />
    </a>
  );
}
