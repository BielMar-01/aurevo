import type { ComponentProps } from "react";

/** Rótulo pequeno em caixa alta, acima de um número ou de uma seção. */
export function Label({ className = "", ...props }: ComponentProps<"p">) {
  return <p className={`label${className ? ` ${className}` : ""}`} {...props} />;
}
