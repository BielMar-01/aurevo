"use client";

import { SHARED_SPACES, spaceOf, type SharedSpace, type Sharing } from "@aurevo/core";
import { CloudUpload, Lock, Trash2, UserRound, Users } from "lucide-react";
import { enqueue } from "@/lib/offline/store";
import { deleteItems } from "@/lib/undo";

/** Quem vê o item, e quem o criou quando não foi a própria pessoa. */
export function VisibilityLabel({ short, ...item }: Sharing & { short?: boolean }) {
  const space = spaceOf(item);
  const Icon = space ? Users : Lock;
  return (
    <>
      {space && (
        <span
          className={`rounded-full px-3 py-0.5 font-semibold ${space === "couple" ? "bg-space-couple-soft text-space-couple" : "bg-space-family-soft text-space-family"}`}
        >
          {SHARED_SPACES[space]}
        </span>
      )}
      {/* Na linha curta, a etiqueta do espaço já diz que é compartilhado: falta só quem criou. */}
      {!(short && space && !item.author) && (
        <span className="inline-flex items-center gap-1">
          <Icon aria-hidden className="size-4" />
          {space ? (item.author ? `por ${item.author}` : "Compartilhado") : "Só você"}
        </span>
      )}
    </>
  );
}

const WITH: Record<SharedSpace, string> = { couple: "o casal", family: "a família" };

interface ShareProps {
  itemId: string;
  title: string;
  current: SharedSpace | null;
  /** Os espaços que a pessoa tem. */
  spaces: SharedSpace[];
  /** Quando o que muda não é um item, como uma lista inteira. */
  onMove?: (to: SharedSpace | null) => void;
}

/** RN-035: muda quem vê. Só aparece para quem criou. */
export function ShareControl({ itemId, title, current, spaces, onMove }: ShareProps) {
  const send = (to: SharedSpace | null) =>
    void enqueue({
      id: crypto.randomUUID(),
      itemId,
      type: "setShared",
      shared: Boolean(to),
      ...(to ? { to } : {}),
    });
  const move = onMove ?? send;

  // Com os dois espaços, um botão de liga e desliga não diria para onde vai.
  if (spaces.length > 1) {
    return (
      <select
        // Muda na hora: não é rascunho.
        data-no-draft
        aria-label={`Quem vê: ${title}`}
        className="field w-auto! shrink-0 px-2! text-[0.8125rem]!"
        value={current ?? ""}
        onChange={(e) => move((e.target.value || null) as SharedSpace | null)}
      >
        <option value="">Só você</option>
        {spaces.map((space) => (
          <option key={space} value={space}>
            {SHARED_SPACES[space]}
          </option>
        ))}
      </select>
    );
  }

  const only = spaces[0]!;
  const Icon = current ? UserRound : Users;
  const label = current ? `Deixar só para você: ${title}` : `Compartilhar com ${WITH[only]}: ${title}`;
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => move(current ? null : only)}
      className="flex size-11 shrink-0 items-center justify-center rounded-full text-ink-muted"
    >
      <Icon aria-hidden className="size-5" strokeWidth={1.75} />
    </button>
  );
}

export function WaitingChip() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-warning-soft px-3 py-0.5 font-semibold text-warning">
      <CloudUpload aria-hidden className="size-4" />
      Aguardando envio
    </span>
  );
}

interface DeleteProps {
  itemId: string;
  label: string;
  /** O que dizer depois de apagar, junto com "Desfazer". */
  done: string;
  /** Pergunta antes de apagar, quando o que sai é mais do que uma linha. */
  question?: string;
  /** Nos detalhes, o botão diz o que faz em vez de mostrar só a lixeira. */
  text?: string;
}

export function DeleteButton({ itemId, label, done, question, text }: DeleteProps) {
  return (
    <button
      type="button"
      aria-label={label}
      // RN-056: exclusão lógica.
      onClick={() => {
        if (question && !window.confirm(question)) return;
        void deleteItems([itemId], done);
      }}
      className={
        text
          ? "button-ghost gap-2 self-start"
          : "flex size-11 items-center justify-center rounded-full text-ink-muted"
      }
    >
      <Trash2 aria-hidden className="size-5" strokeWidth={1.75} />
      {text}
    </button>
  );
}
