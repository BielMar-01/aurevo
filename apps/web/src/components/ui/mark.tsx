import type { ComponentProps } from "react";

/** Marca-texto num trecho: o que merece atenção, sem alarme. */
export function Mark({ className = "", ...props }: ComponentProps<"mark">) {
  return <mark className={`mark${className ? ` ${className}` : ""}`} {...props} />;
}
