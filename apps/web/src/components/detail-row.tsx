"use client";

import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { Modal } from "./modal";

interface Props {
  /** O nome do que a linha mostra: vira o título dos detalhes. */
  title: string;
  /** O que aparece na linha. */
  summary: React.ReactNode;
  /** Os detalhes e as ações, num modal. */
  children: React.ReactNode;
}

/** A linha inteira é o botão: as ações ficam nos detalhes, e a lista fica curta. */
export function DetailRow({ title, summary, children }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="flex min-h-12 w-full items-center gap-2 rounded-md text-left"
      >
        <span className="sr-only">Detalhes de {title}. </span>
        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3">{summary}</span>
        <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-muted" />
      </button>
      {open && (
        <Modal title={title} onClose={() => setOpen(false)}>
          <div className="flex flex-col gap-3">{children}</div>
        </Modal>
      )}
    </>
  );
}

/** Rótulo e valor, para os detalhes. */
export function Facts({ items }: { items: [string, React.ReactNode][] }) {
  return (
    <dl className="ruled-facts">
      {items
        .filter(([, value]) => value !== null && value !== undefined && value !== false && value !== "")
        .map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 border-t border-rule py-2">
            <dt className="text-ink-muted">{label}</dt>
            <dd className="min-w-0 text-right font-semibold break-words">{value}</dd>
          </div>
        ))}
    </dl>
  );
}
