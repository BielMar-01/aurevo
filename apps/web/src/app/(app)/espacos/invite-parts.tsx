"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { normalizeInviteCode } from "@/lib/invite";

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [message, setMessage] = useState<string>();

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setMessage("Copiado.");
    } catch {
      setMessage("Não consegui copiar. Selecione o texto e copie.");
    }
  }

  return (
    <>
      <button type="button" onClick={() => void copy()} className="button-ghost">
        {label}
      </button>
      <span role="status" className="text-[0.8125rem] text-ink-muted empty:hidden">
        {message}
      </span>
    </>
  );
}

/** Quem recebeu só o código digita aqui. */
export function EnterCodeForm() {
  const router = useRouter();
  const [error, setError] = useState<string>();

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = normalizeInviteCode(String(new FormData(event.currentTarget).get("code") ?? ""));
    if (!code) return setError("O código começa com AUR-.");
    router.push(`/convite/${code}`);
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
      <label className="flex min-w-0 flex-1 flex-col gap-1 font-semibold">
        Código do convite
        <input
          className="field font-normal uppercase"
          name="code"
          placeholder="AUR-…"
          autoCapitalize="characters"
          autoComplete="off"
          maxLength={44}
        />
      </label>
      <button className="button-ghost">Ver convite</button>
      {error && (
        <p role="alert" className="w-full text-negative">
          {error}
        </p>
      )}
    </form>
  );
}
