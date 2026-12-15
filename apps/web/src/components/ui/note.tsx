import type { ComponentProps } from "react";

/** Bilhete colado na página, com fita adesiva: avisos e destaques que não são alarme. */
export function Note({ className = "", ...props }: ComponentProps<"div">) {
  return <div className={`note${className ? ` ${className}` : ""}`} {...props} />;
}
