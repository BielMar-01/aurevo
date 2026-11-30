"use client";

import type { Person, SharedSpace } from "@aurevo/core";
import { ModalButton } from "@/components/modal";
import { NewItemForm } from "./new-item-form";

interface Props {
  kind: "task" | "habit";
  spaces: SharedSpace[];
  people?: Partial<Record<SharedSpace, Person[]>>;
  /** Onde o item nasce se a pessoa não mudar. null: "Só você". */
  initial: SharedSpace | null;
}

const TEXT = {
  task: { button: "Nova tarefa", title: "Nova tarefa", label: "O que precisa fazer" },
  habit: { button: "Novo hábito ou meta", title: "Novo hábito ou meta", label: "Nome do hábito" },
} as const;

/** Botão que abre a inclusão de uma tarefa ou de um hábito. Funciona sem internet. */
export function NewItemButton({ kind, spaces, people, initial }: Props) {
  const { button, title, label } = TEXT[kind];
  return (
    <ModalButton label={button} title={title} variant="primary" className="w-full">
      <NewItemForm kind={kind} label={label} spaces={spaces} people={people} initial={initial} />
    </ModalButton>
  );
}
