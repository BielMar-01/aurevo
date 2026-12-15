"use client";

import type { ComponentProps } from "react";
import { GrowingText } from "../growing-text";

/** Campo de escrever em folha pautada: cresce com o texto, como o caderno. */
export function RuledTextarea({ className = "", ...props }: ComponentProps<typeof GrowingText>) {
  return <GrowingText minRows={3} className={`field-ruled${className ? ` ${className}` : ""}`} {...props} />;
}
