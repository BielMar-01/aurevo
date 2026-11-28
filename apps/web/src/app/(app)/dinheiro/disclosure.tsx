"use client";

import { useState } from "react";

/**
 * Bloco recolhível. `open` vale só na primeira exibição: depois de salvar, a página
 * atualiza os dados e o bloco não pode fechar sozinho, senão esconde a confirmação.
 */
export function Disclosure({
  label,
  open,
  children,
}: {
  label: string;
  open?: boolean;
  children: React.ReactNode;
}) {
  const [initiallyOpen] = useState(open);
  return (
    <details className="mt-3 w-full" open={initiallyOpen}>
      <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-brand">
        {label}
      </summary>
      <div className="mt-2">{children}</div>
    </details>
  );
}
