"use client";

import { useCallback, useEffect, useRef } from "react";

type Props = Omit<React.ComponentProps<"textarea">, "rows"> & {
  /** Texto de uma linha só (nome): Enter envia o formulário em vez de quebrar a linha. */
  single?: boolean;
  /** Linhas mostradas no mínimo. */
  minRows?: number;
};

/**
 * Campo de texto que cresce com o que a pessoa escreve, sem cortar nem rolar por dentro.
 * Fonte de 16px (o iPhone não dá zoom), altura de toque de 44px, e o campo vem para o meio
 * da tela ao receber o foco, para o teclado não cobri-lo.
 */
export function GrowingText({ single, minRows = 1, className = "", onInput, onKeyDown, onFocus, ref, ...rest }: Props) {
  const inner = useRef<HTMLTextAreaElement | null>(null);

  const fit = useCallback(() => {
    const box = inner.current;
    if (!box) return;
    box.style.height = "auto";
    box.style.height = `${box.scrollHeight}px`;
  }, []);

  // O valor inicial, e a janela mudando de largura (girar o celular), mudam as linhas.
  useEffect(() => {
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [fit]);

  return (
    <textarea
      {...rest}
      ref={(node) => {
        inner.current = node;
        if (typeof ref === "function") ref(node);
        else if (ref) ref.current = node;
      }}
      rows={minRows}
      // Evita a correção automática trocar o que a pessoa quis; segue o teclado do aparelho.
      enterKeyHint={single ? "done" : "enter"}
      className={`field resize-none overflow-hidden py-2.5 leading-6 font-normal ${className}`}
      onInput={(event) => {
        fit();
        onInput?.(event);
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (single && event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
          event.preventDefault();
          event.currentTarget.form?.requestSubmit();
        }
      }}
      onFocus={(event) => {
        onFocus?.(event);
        const box = event.currentTarget;
        // Depois de o teclado abrir.
        window.setTimeout(() => box.scrollIntoView({ block: "center", behavior: "smooth" }), 250);
      }}
    />
  );
}
