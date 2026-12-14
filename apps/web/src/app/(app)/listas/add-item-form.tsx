"use client";

import {
  parseBRL,
  suggestPurchases,
  suggestShoppingArt,
  type ArtKey,
  type BoughtItem,
  type SharedSpace,
  type TodayData,
} from "@aurevo/core";
import { useRef, useState } from "react";
import { Art } from "@/components/art";
import { useModal } from "@/components/modal";
import { enqueue } from "@/lib/offline/store";

export const BAD_PRICE = "Escreva o preço assim: 12,50";

/** Vazio é "sem preço"; null é um texto que não dá para ler como preço. */
export function readPrice(text: string): { cents: number | undefined } | null {
  if (!text.trim()) return { cents: undefined };
  const cents = parseBRL(text);
  return cents === null || cents < 0 ? null : { cents };
}

/** A ilustração escolhida ou, sem escolha, a sugerida pelo nome. */
export const artFor = (title: string, image?: string | null): ArtKey | null =>
  image === "art:none" ? null : image?.startsWith("art:") ? (image.slice(4) as ArtKey) : suggestShoppingArt(title);

interface AddItemProps {
  list: string;
  priced: boolean;
  space: SharedSpace | null;
  /** O que dá para repetir com um toque, conforme o que a pessoa digita. */
  suggest: (typed: string) => BoughtItem[];
}

export const readQuantity = (values: FormData) => {
  const quantity = String(values.get("quantity") ?? "").trim();
  return quantity ? { quantity } : {};
};

export function AddItemForm({ list, priced, space, suggest }: AddItemProps) {
  const [error, setError] = useState<string>();
  const [typed, setTyped] = useState("");
  /** O último que entrou: o modal fica aberto para anotar vários seguidos. */
  const [added, setAdded] = useState<string>();
  const nameInput = useRef<HTMLInputElement>(null);
  const modal = useModal();
  const suggestions = suggest(typed);

  const add = (title: string, extra: { quantity?: string; priceCents?: number; art?: ArtKey }) =>
    enqueue({
      id: crypto.randomUUID(),
      itemId: crypto.randomUUID(),
      type: "create",
      kind: "list_item",
      list,
      title,
      dueAt: null,
      createdAt: new Date().toISOString(),
      ...(space ? { shared: true, to: space } : {}),
      ...extra,
    });

  /** Repete a última compra: mesma quantidade, preço e ilustração. */
  async function addAgain(bought: BoughtItem) {
    setError(undefined);
    // O que estava digitado era só a busca.
    if (typed) {
      nameInput.current!.form!.reset();
      setTyped("");
    }
    const saved = await add(bought.title, {
      ...(bought.quantity ? { quantity: bought.quantity } : {}),
      ...(priced && bought.priceCents !== null ? { priceCents: bought.priceCents } : {}),
      ...(bought.image && bought.image !== "art:none" ? { art: bought.image.slice(4) as ArtKey } : {}),
    });
    if (!saved) return setError(`Não consegui salvar "${bought.title}". Tente de novo.`);
    setAdded(bought.title);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const title = String(values.get("title") ?? "").trim();
    const price = readPrice(String(values.get("price") ?? ""));
    if (!title) return setError("Escreva um nome.");
    if (!price) return setError(BAD_PRICE);

    // Limpa e volta ao nome, para anotar vários itens em seguida.
    form.reset();
    setTyped("");
    nameInput.current?.focus();
    setError(undefined);
    const saved = await add(title, {
      ...(price.cents === undefined ? {} : { priceCents: price.cents }),
      ...readQuantity(values),
    });
    if (!saved) return setError(`Não consegui salvar "${title}". Tente de novo.`);
    setAdded(title);
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
      <label className="flex min-w-0 flex-[3_1_12rem] flex-col gap-1 font-semibold">
        Novo item
        <input
          ref={nameInput}
          autoFocus={Boolean(modal)}
          className="field font-normal"
          name="title"
          maxLength={200}
          autoComplete="off"
          onChange={(e) => setTyped(e.target.value)}
          required
        />
      </label>
      <label className="flex min-w-0 flex-[1_1_6rem] flex-col gap-1 font-semibold">
        Quantidade (opcional)
        <input className="field font-normal" name="quantity" maxLength={20} placeholder="2 kg" autoComplete="off" />
      </label>
      {priced && (
        <label className="flex min-w-0 flex-[1_1_7rem] flex-col gap-1 font-semibold">
          Preço (opcional)
          <input
            className="field font-normal"
            name="price"
            inputMode="decimal"
            placeholder="0,00"
            autoComplete="off"
          />
        </label>
      )}
      <button className="button-primary">Adicionar</button>
      <p role="status" className="w-full font-semibold text-positive empty:hidden">
        {added && `Entrou na lista: ${added}`}
      </p>
      {error && (
        <p role="alert" className="w-full text-negative">
          {error}
        </p>
      )}
      {suggestions.length > 0 && (
        <div role="group" aria-label="Comprados antes" className="w-full">
          <p className="text-[0.8125rem] text-ink-muted">Comprados antes: toque para pôr na lista.</p>
          <div className="mt-1 flex flex-wrap gap-2">
            {suggestions.map((bought) => (
              <button
                key={bought.title}
                type="button"
                aria-label={`Pôr de novo: ${bought.title}`}
                onClick={() => void addAgain(bought)}
                className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-md border border-line-strong bg-surface-100 py-1 pr-3 pl-1 font-semibold"
              >
                <Art name={artFor(bought.title, bought.image)} className="size-8" />
                <span className="min-w-0 break-words">{bought.title}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {modal && (
        <button type="button" className="button-ghost w-full" onClick={modal.dismiss}>
          Concluir
        </button>
      )}
    </form>
  );
}

/** O que sugerir enquanto a pessoa digita. Desejos não se compram de novo. */
export const suggestionsFor =
  (view: TodayData, list: string, space: SharedSpace | null) => (typed: string) =>
    list === "wishes"
      ? []
      : suggestPurchases({
          history: view.bought ?? [],
          items: view.listItems ?? [],
          list,
          space,
          typed,
        });
