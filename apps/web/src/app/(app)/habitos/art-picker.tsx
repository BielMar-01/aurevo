"use client";

import { ARTS, HABIT_CATEGORIES, NO_ART, type ArtCategory, type ArtKey, type Sharing } from "@aurevo/core";
import { ImageOff, Sparkle } from "lucide-react";
import { useState } from "react";
import { Art } from "@/components/art";
import { shrinkPhoto } from "@/lib/shrink-photo";
import { enqueue, sync } from "@/lib/offline/store";

const TILE =
  "flex cursor-pointer flex-col items-center gap-1 rounded-md border border-transparent p-1 text-center text-[0.6875rem] leading-3 has-checked:border-ink has-checked:bg-note has-focus-visible:outline-2";

type Choice = ArtKey | "" | typeof NO_ART;

interface GridProps {
  /** Nome do grupo: um por formulário na tela. */
  name: string;
  value: Choice;
  onChange: (value: Choice) => void;
  /** A parte da galeria que faz sentido na tela, por assunto. */
  categories: ArtCategory[];
  /** Com isto, a primeira opção tira a imagem em vez de deixar o app escolher. */
  autoLabel?: string;
  /** Oferece "Sem imagem": nem a sugerida pelo nome aparece. */
  allowNone?: boolean;
}

function Tile({ name, art, value, onChange }: { name: string; art: ArtKey; value: Choice; onChange: (value: Choice) => void }) {
  return (
    <label className={TILE}>
      <input type="radio" name={name} value={art} checked={value === art} onChange={() => onChange(art)} className="sr-only" />
      <Art name={art} className="size-14" />
      {ARTS[art]}
    </label>
  );
}

/** A galeria. "Automática" deixa o app escolher pelo nome; "Sem imagem" tira de vez. */
export function ArtGrid({ name, value, onChange, categories, autoLabel = "Automática", allowNone }: GridProps) {
  const listed = categories.some((category) => category.arts.includes(value as ArtKey));
  // Uma escolha antiga de fora da galeria desta tela continua aparecendo.
  const outside = value && value !== NO_ART && ARTS[value] && !listed ? [value] : [];
  return (
    <div role="radiogroup" aria-label="Imagem" className="flex flex-col gap-3">
      <div className="grid grid-cols-4 gap-1 sm:grid-cols-7">
      <label className={TILE}>
        <input type="radio" name={name} value="" checked={value === ""} onChange={() => onChange("")} className="sr-only" />
        <span className="flex size-14 items-center justify-center rounded-md border border-dashed border-line-strong">
          <Sparkle aria-hidden className="size-6" strokeWidth={1.75} />
        </span>
        {autoLabel}
      </label>
      {allowNone && (
        <label className={TILE}>
          <input type="radio" name={name} value={NO_ART} checked={value === NO_ART} onChange={() => onChange(NO_ART)} className="sr-only" />
          <span className="flex size-14 items-center justify-center rounded-md border border-line-strong">
            <ImageOff aria-hidden className="size-6" strokeWidth={1.75} />
          </span>
          Sem imagem
        </label>
      )}
      {outside.map((key) => (
        <Tile key={key} name={name} art={key} value={value} onChange={onChange} />
      ))}
      </div>
      {categories.map((category) => (
        <div key={category.key} role="group" aria-label={category.label}>
          <p className="mb-1 text-[0.8125rem] font-semibold text-ink-muted">{category.label}</p>
          <div className="grid grid-cols-4 gap-1 sm:grid-cols-7">
            {category.arts.map((key) => (
              <Tile key={key} name={name} art={key} value={value} onChange={onChange} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Na criação: a escolha vai junto no formulário, no campo "art". */
export function ArtField({ plain }: { plain?: boolean }) {
  const [value, setValue] = useState<Choice>("");
  return (
    <details>
      <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold text-brand">
        Imagem: {value === NO_ART ? "sem imagem" : value ? ARTS[value] : plain ? "nenhuma" : "automática"}
      </summary>
      <ArtGrid
        name="art"
        value={value}
        onChange={setValue}
        categories={HABIT_CATEGORIES}
        autoLabel={plain ? "Sem imagem" : undefined}
      />
    </details>
  );
}

interface EditorProps {
  item: Sharing & { id: string; image?: string | null };
  /** "hábito" ou "item", para os textos. */
  noun: "hábito" | "item" | "tarefa";
  categories: ArtCategory[];
}

/** Na edição: cada escolha vale na hora. A foto precisa de internet e é de quem criou. */
export function ImageEditor({ item, noun, categories }: EditorProps) {
  // A tarefa não tem imagem sugerida pelo nome: sem escolha, fica sem imagem.
  const plain = noun === "tarefa";
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ error?: string; done?: string }>({});
  const photo = item.image?.startsWith("photo:");
  const mine = !item.author;
  // A foto de outra pessoa não é trocada nem retirada.
  if (photo && !mine) {
    return <p className="text-[0.8125rem] text-ink-muted">A foto é de quem criou o {noun}.</p>;
  }
  const chosen = item.image?.startsWith("art:") ? (item.image.slice(4) as ArtKey | typeof NO_ART) : "";

  const choose = (art: Choice) =>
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
          categories={categories}
          autoLabel={plain ? "Sem imagem" : undefined}
          allowNone={!plain}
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
