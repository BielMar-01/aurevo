"use client";

/** Criar uma lista e as opções de cada lista criada (nome, ícone, quem vê, receita). */
import {
  SHARED_SPACES,
  SHOPPING_CATEGORIES,
  spaceOf,
  type ListItem,
  type SharedSpace,
  type UserList,
} from "@aurevo/core";
import { useState } from "react";
import { CheckField, Field } from "@/components/fields";
import { ModalButton } from "@/components/modal";
import { enqueue } from "@/lib/offline/store";
import { ArtGrid } from "../habitos/art-picker";
import { ShareControl } from "../hoje/item-parts";

export function NewListForm({
  space,
  onDone,
}: {
  space: SharedSpace | null;
  /** O id da lista criada, ou nada quando a pessoa desiste. */
  onDone: (id?: string) => void;
}) {
  const [error, setError] = useState<string>();

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const name = String(values.get("name") ?? "").trim();
    if (!name) return setError("Escreva o nome da lista.");
    const itemId = crypto.randomUUID();
    const saved = await enqueue({
      id: crypto.randomUUID(),
      itemId,
      type: "createList",
      name,
      priced: Boolean(values.get("priced")),
      createdAt: new Date().toISOString(),
      ...(values.get("recipe") ? { recipe: true } : {}),
      ...(space ? { to: space } : {}),
    });
    if (!saved) return setError("Não consegui criar a lista. Tente de novo.");
    onDone(itemId);
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <Field label="Nome da lista" name="name" maxLength={40} required autoFocus />
      <CheckField label="Os itens podem ter preço" name="priced" />
      <CheckField label="É uma receita (ingredientes e passo a passo)" name="recipe" />
      <p className="text-[0.8125rem] text-ink-muted">
        {space ? `A lista será do espaço ${SHARED_SPACES[space]}.` : "Só você verá esta lista."}
      </p>
      <div className="flex flex-wrap gap-2">
        <button className="button-primary">Criar lista</button>
        <button type="button" className="button-ghost" onClick={() => onDone()}>
          Cancelar
        </button>
      </div>
      {error && (
        <p role="alert" className="text-negative">
          {error}
        </p>
      )}
    </form>
  );
}

interface ListOptionsProps {
  list: UserList;
  items: ListItem[];
  spaces: SharedSpace[];
  /** Depois de mudar quem vê, a tela acompanha a lista. */
  onMoved: (to: SharedSpace | null) => void;
}

export function ListOptions({ list, items, spaces, onMoved }: ListOptionsProps) {
  const [message, setMessage] = useState<string>();
  // O que outra pessoa anotou não pode virar "Só você" de quem criou a lista.
  const onlyMine = items.every((item) => !item.author);

  async function rename(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name") ?? "").trim();
    if (!name) return setMessage("Escreva o nome da lista.");
    const saved = await enqueue({ id: crypto.randomUUID(), itemId: list.id, type: "renameList", name });
    setMessage(saved ? "Nome salvo." : "Não consegui salvar. Tente de novo.");
  }

  function remove() {
    const count = items.length;
    const extra = count > 0 ? ` Os itens dela (${count}) saem junto.` : "";
    if (!window.confirm(`Excluir a lista "${list.name}"?${extra}`)) return;
    void enqueue({
      id: crypto.randomUUID(),
      itemId: list.id,
      type: "deleteList",
      deletedAt: new Date().toISOString(),
    });
  }

  return (
    <ModalButton label="Opções da lista" title={`Opções: ${list.name}`}>
      <div className="flex flex-col gap-4">
        <form onSubmit={rename} className="flex flex-wrap items-end gap-2">
          <div className="min-w-0 flex-1 basis-48">
            <Field label="Novo nome" name="name" defaultValue={list.name} key={list.name} maxLength={40} required />
          </div>
          <button className="button-ghost">Renomear</button>
        </form>
        {message && (
          <p role="status" className="font-semibold">
            {message}
          </p>
        )}
        <fieldset className="flex flex-col gap-1 border-t border-line pt-3">
          <legend className="font-semibold">Ícone da lista</legend>
          {/* Cada escolha já salva: não é rascunho. */}
          <div data-no-draft>
            <ArtGrid
              name={`icon-${list.id}`}
              value={list.icon ?? ""}
              autoLabel="Sem ícone"
              categories={SHOPPING_CATEGORIES}
              onChange={(art) =>
                void enqueue({
                  id: crypto.randomUUID(),
                  itemId: list.id,
                  type: "setListIcon",
                  art: art && art !== "none" ? art : null,
                })
              }
            />
          </div>
        </fieldset>
        {spaces.length > 0 && !list.author && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">Quem vê a lista</span>
            {onlyMine ? (
              <ShareControl
                itemId={list.id}
                title={list.name}
                current={spaceOf(list)}
                spaces={spaces}
                onMove={(to) => {
                  void enqueue({
                    id: crypto.randomUUID(),
                    itemId: list.id,
                    type: "setListShared",
                    ...(to ? { to } : {}),
                  });
                  onMoved(to);
                }}
              />
            ) : (
              <span className="w-full text-[0.8125rem] text-ink-muted">
                Há itens anotados por outra pessoa: para mudar quem vê, eles precisam sair antes.
              </span>
            )}
          </div>
        )}
        {list.canDelete !== false && (
          <button type="button" className="button-ghost self-start" onClick={remove}>
            Excluir lista
          </button>
        )}
      </div>
    </ModalButton>
  );
}
