"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Avatar, photoChanged } from "@/components/avatar";
import { shrinkPhoto } from "@/lib/shrink-photo";

export function PhotoEditor({ hasPhoto }: { hasPhoto: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ error?: string; done?: string }>({});

  async function send(init: () => Promise<RequestInit>, done: string) {
    setBusy(true);
    setMessage({});
    try {
      const response = await fetch("/api/profile/photo", await init());
      if (!response.ok) throw new Error(String(response.status));
      photoChanged();
      setMessage({ done });
      router.refresh();
    } catch {
      setMessage({ error: "Não consegui salvar a foto. Confira a conexão e tente outra imagem." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-4">
      <Avatar className="size-24" />
      <div className="flex min-w-0 flex-1 basis-48 flex-col items-start gap-2">
        <label className="button-ghost cursor-pointer has-disabled:opacity-60">
          {busy ? "Salvando…" : hasPhoto ? "Trocar foto" : "Enviar foto"}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              void send(
                async () => ({
                  method: "POST",
                  headers: { "Content-Type": "image/jpeg" },
                  body: await shrinkPhoto(file),
                }),
                "Foto salva.",
              );
            }}
          />
        </label>
        {hasPhoto && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (!window.confirm("Remover a sua foto?")) return;
              void send(async () => ({ method: "DELETE" }), "Foto removida.");
            }}
            className="min-h-11 font-semibold text-ink-muted underline"
          >
            Remover foto
          </button>
        )}
        <p className="text-[0.8125rem] text-ink-muted">Você e a outra pessoa do Casal veem a sua foto. Ninguém mais.</p>
        {message.done && (
          <p role="status" className="font-semibold text-positive">
            {message.done}
          </p>
        )}
        {message.error && (
          <p role="alert" className="text-negative">
            {message.error}
          </p>
        )}
      </div>
    </div>
  );
}
