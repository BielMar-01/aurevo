"use client";

import { useState } from "react";

/** Mostra um endereço secreto uma única vez, com botão de copiar. */
export function CopyBox({ path, label }: { path: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const url = typeof window === "undefined" ? path : `${window.location.origin}${path}`;
  return (
    <div role="status" className="sticky-note flex flex-col gap-2">
      <p className="font-semibold">{label}</p>
      <input readOnly aria-label="Endereço do link" value={url} onFocus={(e) => e.currentTarget.select()} className="field font-mono text-[0.8125rem]" />
      <button
        type="button"
        className="button-primary"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
          } catch {
            setCopied(false);
          }
        }}
      >
        {copied ? "Copiado" : "Copiar o endereço"}
      </button>
      <p className="text-[0.8125rem]">Guarde agora: por segurança, este endereço não aparece de novo. Quem tiver o link tem o acesso.</p>
    </div>
  );
}
