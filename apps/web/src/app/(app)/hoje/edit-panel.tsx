"use client";

import { oneLine, type Operation } from "@aurevo/core";
import { Pencil } from "lucide-react";
import { useState } from "react";
import { GrowingText } from "@/components/growing-text";
import { Modal } from "@/components/modal";
import { enqueue } from "@/lib/offline/store";

export function EditButton({
  label,
  open,
  onClick,
}: {
  label: string;
  open: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-expanded={open}
      onClick={onClick}
      className={`flex size-11 shrink-0 items-center justify-center rounded-full ${open ? "bg-surface-300 text-ink" : "text-ink-muted"}`}
    >
      <Pencil aria-hidden className="size-5" strokeWidth={1.75} />
    </button>
  );
}

type EditOp = Extract<Operation, { type: "edit" }>;
type Changes = Omit<EditOp, "id" | "itemId" | "type" | "kind" | "title">;

interface Props {
  itemId: string;
  kind: EditOp["kind"];
  title: string;
  /** Campos próprios do tipo. */
  children?: React.ReactNode;
  /** Lê os campos próprios; `error` interrompe o envio. */
  read: (values: FormData) => Changes | { error?: string };
  onClose: () => void;
  /** Controles que não fazem parte do formulário, como "Quem vê". */
  extra?: React.ReactNode;
}

/** Edição num modal. Também funciona sem rede. */
export function EditPanel({ itemId, kind, title, children, read, onClose, extra }: Props) {
  const [error, setError] = useState<string>();

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const name = oneLine(String(values.get("title") ?? ""));
    if (!name) return setError("Escreva um nome.");
    const changes = read(values);
    if ("error" in changes && changes.error) return setError(changes.error);
    const saved = await enqueue({
      id: crypto.randomUUID(),
      itemId,
      type: "edit",
      kind,
      title: name,
      ...(changes as Changes),
    });
    if (!saved) return setError("Não consegui salvar. Tente de novo.");
    onClose();
  }

  return (
    <Modal title={`Editar ${title}`} onClose={onClose}>
    <div className="flex flex-col gap-3">
      <form onSubmit={submit} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 font-semibold">
          Nome
          <GrowingText single name="title" defaultValue={title} maxLength={200} required />
        </label>
        {children}
        <div className="flex flex-wrap gap-2">
          <button className="button-primary">Salvar</button>
          <button type="button" className="button-ghost" onClick={onClose}>
            Cancelar
          </button>
        </div>
        {error && (
          <p role="alert" className="text-negative">
            {error}
          </p>
        )}
      </form>
      {extra}
    </div>
    </Modal>
  );
}
