"use client";

import { Camera, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { shrinkPhotoFit } from "@/lib/shrink-photo";

const ERRORS: Record<string, string> = {
  too_many: "Você já guardou 100 fotos de exercícios. Tire uma para guardar outra.",
  too_large: "Essa foto ficou grande demais. Tente outra.",
};

/**
 * Guarda, troca ou tira a foto própria de um exercício (RN-214). Só a pessoa vê a foto. Precisa de
 * internet; sem rede o exercício continua com o texto de sempre.
 */
export function ExercisePhotoEditor({ exercise, name, hasPhoto }: { exercise: string; name: string; hasPhoto: boolean }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>();
  const url = `/api/exercise-photo?id=${encodeURIComponent(exercise)}`;

  async function send(file: File) {
    setBusy(true);
    setMessage(undefined);
    try {
      const body = await shrinkPhotoFit(file);
      const response = await fetch(url, { method: "POST", headers: { "Content-Type": "image/jpeg" }, body });
      if (!response.ok) {
        const reason = ((await response.json().catch(() => null)) as { error?: string } | null)?.error ?? "";
        setMessage(ERRORS[reason] ?? "Não consegui guardar a foto. Tente de novo.");
      } else {
        router.refresh();
      }
    } catch (error) {
      setMessage(error instanceof Error && error.message === "too_large" ? ERRORS.too_large : "Sem conexão. Guardar a foto precisa de internet.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function remove() {
    if (!window.confirm(`Tirar a sua foto de "${name}"?`)) return;
    setBusy(true);
    setMessage(undefined);
    try {
      const response = await fetch(url, { method: "DELETE" });
      if (response.ok) router.refresh();
      else setMessage("Não consegui tirar a foto. Tente de novo.");
    } catch {
      setMessage("Sem conexão. Tirar a foto precisa de internet.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap gap-2">
        <button type="button" className="button-ghost inline-flex items-center gap-2" disabled={busy} onClick={() => input.current?.click()}>
          <Camera aria-hidden className="size-5" />
          {busy ? "Salvando…" : hasPhoto ? "Trocar a minha foto" : "Guardar uma foto minha"}
        </button>
        {hasPhoto && (
          <button type="button" className="button-ghost inline-flex items-center gap-2" disabled={busy} onClick={() => void remove()}>
            <Trash2 aria-hidden className="size-5" />
            Tirar a minha foto
          </button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-label={`Escolher uma foto para ${name}`}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void send(file);
        }}
      />
      <p className="text-[0.8125rem] text-ink-muted">Só você vê. Uma foto por exercício; a nova troca a anterior.</p>
      {message && (
        <p role="alert" className="text-negative">
          {message}
        </p>
      )}
    </div>
  );
}
