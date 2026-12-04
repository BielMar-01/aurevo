import { MUSCLES, type Muscle } from "@aurevo/core";
import { useId } from "react";
import { muscleFigureSvg } from "@/lib/muscle-figure";

/** O corpo de frente e de costas com os músculos do exercício em destaque: o primeiro é o principal. */
export function MuscleFigure({ muscles, className = "" }: { muscles: readonly Muscle[]; className?: string }) {
  // O id do React tem ":" e o SVG não gosta dele dentro de url(#...).
  const uid = `mf${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const names = muscles.map((m) => MUSCLES[m]);
  const label = `Músculos trabalhados: ${names.join(", ")}`;
  return (
    <figure className={`m-0 ${className}`}>
      {/* O desenho é texto SVG feito aqui mesmo, sem nada digitado por pessoas: não há o que sanitizar. */}
      <div aria-hidden={false} dangerouslySetInnerHTML={{ __html: muscleFigureSvg(muscles, uid, label) }} />
      <figcaption className="mt-1 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[0.8125rem] text-ink-muted">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className="inline-block size-3 rounded-full bg-[#2f4fb8]" />
          {names[0] ?? "—"}
        </span>
        {names.length > 1 && (
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="inline-block size-3 rounded-full bg-[#8fa6e8]" />
            {names.slice(1).join(", ")}
          </span>
        )}
      </figcaption>
    </figure>
  );
}
