import type { ComponentProps } from "react";

/** Linha de apoio sob o título, em itálico serifado ("Bom dia, Ana. Você tem 4 tarefas para hoje."). */
export function Subtitle({ className = "", ...props }: ComponentProps<"p">) {
  return <p className={`font-display text-lg leading-normal mb-5 text-ink-muted italic${className ? ` ${className}` : ""}`} {...props} />;
}
