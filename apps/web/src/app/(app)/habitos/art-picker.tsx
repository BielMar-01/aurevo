"use client";

import { ARTS, HABIT_ARTS, type ArtKey, type Sharing } from "@aurevo/core";
import { Sparkle } from "lucide-react";
import { useState } from "react";
import { Art } from "@/components/art";
import { shrinkPhoto } from "@/lib/shrink-photo";
import { enqueue, sync } from "@/lib/offline/store";

const TILE =
  "flex cursor-pointer flex-col items-center gap-1 rounded-md border border-transparent p-1 text-center text-[0.6875rem] leading-3 has-checked:border-ink has-checked:bg-note has-focus-visible:outline-2";

interface GridProps {
  /** Nome do grupo: um por formulário na tela. */
  name: string;
  value: ArtKey | "";
  onChange: (value: ArtKey | "") => void;
  /** A parte da galeria que faz sentido na tela. */
  arts: ArtKey[];
}

/** A galeria. "Automática" deixa o app escolher pelo nome. */
function ArtGrid({ name, value, onChange, arts }: GridProps) {
  return (
    <div role="radiogroup" aria-label="Imagem" className="grid grid-cols-4 gap-1 sm:grid-cols-7">
      <label className={TILE}>
        <input type="radio" name={name} value="" checked={value === ""} onChange={() => onChange("")} className="sr-only" />
        <span className="flex size-14 items-center justify-center rounded-md border border-dashed border-line-strong">
          <Sparkle aria-hidden className="size-6" strokeWidth={1.75} />
        </span>
        Automática
      </label>
      {/* Uma escolha antiga de fora desta parte continua aparecendo. */}
      {(value && ARTS[value] && !arts.includes(value) ? [value, ...arts] : arts).map((key) => (
        <label key={key} className={TILE}>
          <input type="radio" name={name} value={key} checked={value === key} onChange={() => onChange(key)} className="sr-only" />
          <Art name={key} className="size-14" />
          {ARTS[key]}
        </label>
      ))}
    </div>
  );
}

/** Na criação: a escolha vai junto no formulário, no campo "art". */
export function ArtField() {
  const [value, setValue] = useState<ArtKey | "">("");
  return (
    <details>
      <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold text-brand">
        Imagem: {value ? ARTS[value] : "automática"}
      </summary>
      <ArtGrid name="art" value={value} onChange={setValue} arts={HABIT_ARTS} />
    </details>
  );
}

interface EditorProps {
  item: Sharing & { id: string; image?: string | null };
  /** "hábito" ou "item", para os textos. */
  noun: "hábito" | "item";
  arts: ArtKey[];
}

/** Na edição: cada escolha vale na hora. A foto precisa de internet e é de quem criou. */
export function ImageEditor({ item, noun, arts }: EditorProps) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ error?: string; done?: string }>({});
  const photo = item.image?.startsWith("photo:");
  const mine = !item.author;
  // A foto de outra pessoa não é trocada nem retirada.
  if (photo && !mine) {
    return <p className="text-[0.8125rem] text-ink-muted">A foto é de quem criou o {noun}.</p>;
  }
  const chosen = item.image?.startsWith("art:") ? (item.image.slice(4) as ArtKey) : "";

  const choose = (art: ArtKey | "") =>
    void enqueue({ id: crypto.randomUUID(), itemId: item.id, type: "setImage", art: art || null });

  async function upload(file: File) {
    setBusy(true);
    setMessage({});
    try {
      // O que ainda está na fila sobe antes: o item precisa existir no servidor.
      await sync();
      const response = await fetch(`/api/habits/photo?id=${item.id}`, {
        method: "POST",
        headers: { "Content-Type": "image/jpeg" },
        body: await shrinkPhoto(file),
      });
      if (!response.ok) throw new Error(String(response.status));
      await sync();
      setMessage({ done: "Foto salva." });
    } catch {
      setMessage({ error: "Não consegui salvar a foto. Confira a conexão e tente de novo." });
    } finally {
      setBusy(false);
    }
  }

  return (
    // Cada escolha já salva: não é rascunho.
    <details data-no-draft className="border-t border-line pt-1">
      <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-brand">
        Trocar imagem
      </summary>
      <div className="flex flex-col items-start gap-2">
        <ArtGrid
          name={`art-${item.id}`}
          value={photo ? ("foto" as ArtKey) : chosen}
          onChange={choose}
          arts={arts}
        />
        {mine && (
          <>
            <label className="button-ghost cursor-pointer has-disabled:opacity-60">
              {busy ? "Salvando…" : photo ? "Trocar a foto" : "Usar uma foto minha"}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                disabled={busy}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) void upload(file);
                }}
              />
            </label>
            <p className="text-[0.8125rem] text-ink-muted">
              A foto aparece para quem vê este {noun}. Para tirá-la, escolha uma ilustração ou
              Automática.
            </p>
          </>
        )}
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
    </details>
  );
}
