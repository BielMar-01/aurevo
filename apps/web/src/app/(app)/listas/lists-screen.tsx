"use client";

import {
  formatBRL,
  itemsOfList,
  listTotals,
  LISTS,
  parseBRL,
  PRICED_LISTS,
  SHARED_SPACES,
  spaceOf,
  type ListItem,
  type ListKey,
  type SharedSpace,
  type TodayData,
} from "@aurevo/core";
import { ArrowLeft, Circle, CircleCheck } from "lucide-react";
import { useRef, useState, useSyncExternalStore } from "react";
import { EmptyState, PageHeader } from "@/components/page-header";
import { enqueue } from "@/lib/offline/store";
import { useOfflineData } from "@/lib/offline/use-offline-data";
import { DeleteButton, ShareControl, WaitingChip } from "../hoje/item-parts";
import { sharedSpacesIn } from "../hoje/spaces";
import { SyncBanner } from "../hoje/sync-banner";

const KEYS = Object.keys(LISTS) as ListKey[];
const BAD_PRICE = "Escreva o preço assim: 12,50";

/** Vazio é "sem preço"; null é um texto que não dá para ler como preço. */
function readPrice(text: string): { cents: number | undefined } | null {
  if (!text.trim()) return { cents: undefined };
  const cents = parseBRL(text);
  return cents === null || cents < 0 ? null : { cents };
}

function AddItemForm({ list, space }: { list: ListKey; space: SharedSpace | null }) {
  const [error, setError] = useState<string>();
  const nameInput = useRef<HTMLInputElement>(null);
  const priced = PRICED_LISTS.includes(list);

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
    nameInput.current?.focus();
    setError(undefined);
    const saved = await enqueue({
      id: crypto.randomUUID(),
      itemId: crypto.randomUUID(),
      type: "create",
      kind: "list_item",
      list,
      title,
      dueAt: null,
      createdAt: new Date().toISOString(),
      ...(space ? { shared: true, to: space } : {}),
      ...(price.cents === undefined ? {} : { priceCents: price.cents }),
    });
    if (!saved) setError(`Não consegui salvar "${title}". Tente de novo.`);
  }

  return (
    <form onSubmit={submit} className="card flex flex-wrap items-end gap-3">
      <label className="flex min-w-0 flex-[3_1_12rem] flex-col gap-1 font-semibold">
        Novo item
        <input ref={nameInput} className="field font-normal" name="title" maxLength={200} required />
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
      {error && (
        <p role="alert" className="w-full text-negative">
          {error}
        </p>
      )}
    </form>
  );
}

function Price({ item }: { item: ListItem }) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string>();
  const current =
    item.priceCents === null ? "" : formatBRL(item.priceCents).replace("R$", "").trim();

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const price = readPrice(String(new FormData(event.currentTarget).get("price") ?? ""));
    if (!price) return setError(BAD_PRICE);
    setError(undefined);
    setEditing(false);
    const cents = price.cents ?? null;
    if (cents !== item.priceCents) {
      await enqueue({
        id: crypto.randomUUID(),
        itemId: item.id,
        type: "setPrice",
        priceCents: cents,
      });
    }
  }

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        aria-label={`Preço de ${item.title}: ${item.priceCents === null ? "sem preço" : formatBRL(item.priceCents)}. Alterar`}
        className="min-h-11 shrink-0 rounded-full px-2 text-[15px] font-semibold text-ink-muted tabular-nums"
      >
        {item.priceCents === null ? "Pôr preço" : formatBRL(item.priceCents)}
      </button>
    );
  }
  return (
    <form onSubmit={submit} className="flex w-full flex-wrap items-center justify-end gap-2">
      <input
        autoFocus
        className="field w-28!"
        name="price"
        aria-label={`Novo preço de ${item.title}`}
        defaultValue={current}
        inputMode="decimal"
        placeholder="0,00"
        autoComplete="off"
      />
      <button className="button-ghost">Salvar</button>
      {error && (
        <p role="alert" className="w-full text-right text-negative">
          {error}
        </p>
      )}
    </form>
  );
}

interface ItemsProps {
  list: ListKey;
  items: ListItem[];
  waiting: Set<string>;
  spaces: SharedSpace[];
}

function Items({ list, items, waiting, spaces }: ItemsProps) {
  const priced = PRICED_LISTS.includes(list);
  const totals = listTotals(items);
  const checked = items.filter((item) => item.doneAt);

  async function clearChecked() {
    if (!window.confirm(`Tirar da lista os itens marcados (${checked.length})?`)) return;
    const deletedAt = new Date().toISOString();
    // Em sequência, para a fila manter a ordem.
    for (const item of checked) {
      await enqueue({ id: crypto.randomUUID(), itemId: item.id, type: "delete", deletedAt });
    }
  }

  if (items.length === 0) return <p className="card text-ink-muted">Lista vazia.</p>;

  return (
    <section className="card">
      <p className="font-semibold">
        {totals.openCount === 0
          ? "Tudo marcado."
          : `Faltam ${totals.openCount} ${totals.openCount === 1 ? "item" : "itens"}`}
        {priced && totals.openCents > 0 && ` · ${formatBRL(totals.openCents)} estimado`}
      </p>
      {priced && (totals.doneCents > 0 || totals.openWithoutPrice > 0) && (
        <p className="text-[13px] text-ink-muted">
          {[
            totals.doneCents > 0 && `Marcados: ${formatBRL(totals.doneCents)}`,
            totals.openWithoutPrice > 0 && `sem preço: ${totals.openWithoutPrice}`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}
      <ul className="mt-2 divide-y divide-line">
        {items.map((item) => {
          const done = Boolean(item.doneAt);
          const StateIcon = done ? CircleCheck : Circle;
          return (
            <li key={item.id} className="flex flex-wrap items-center gap-1 py-2">
              <button
                type="button"
                aria-label={`${done ? "Desmarcar" : "Marcar"}: ${item.title}`}
                onClick={() =>
                  void enqueue({
                    id: crypto.randomUUID(),
                    itemId: item.id,
                    type: "setDone",
                    doneAt: done ? null : new Date().toISOString(),
                  })
                }
                className={`flex size-11 items-center justify-center rounded-full ${done ? "text-brand" : "text-line-strong"}`}
              >
                <StateIcon aria-hidden className="size-6" />
              </button>
              <div className="min-w-0 flex-1">
                <p className={`break-words ${done ? "text-ink-muted line-through" : "font-semibold"}`}>
                  {item.title}
                </p>
                {item.author && <p className="text-[13px] text-ink-muted">por {item.author}</p>}
                {waiting.has(item.id) && (
                  <p className="text-[13px]">
                    <WaitingChip />
                  </p>
                )}
              </div>
              {priced && <Price item={item} />}
              {spaces.length > 0 && !item.author && (
                <ShareControl itemId={item.id} title={item.title} current={spaceOf(item)} spaces={spaces} />
              )}
              {item.canDelete !== false && (
                <DeleteButton itemId={item.id} label={`Excluir: ${item.title}`} />
              )}
            </li>
          );
        })}
      </ul>
      {checked.length > 0 && (
        <button type="button" onClick={() => void clearChecked()} className="button-ghost mt-3">
          Limpar marcados ({checked.length})
        </button>
      )}
    </section>
  );
}

function Segmented({ label, options, selected, onSelect }: {
  label: string;
  options: { key: string; text: string }[];
  selected: string;
  onSelect: (key: string) => void;
}) {
  return (
    <div role="group" aria-label={label} className="grid auto-cols-fr grid-flow-col gap-1 rounded-full bg-surface-300 p-1">
      {options.map((option) => (
        <button
          key={option.key}
          type="button"
          aria-pressed={option.key === selected}
          onClick={() => onSelect(option.key)}
          className={`min-h-11 rounded-full font-semibold ${option.key === selected ? "bg-surface-200 text-ink shadow-sm" : "text-ink-muted"}`}
        >
          {option.text}
        </button>
      ))}
    </div>
  );
}

/** /listas#casal e /listas#familia abrem direto na lista certa, inclusive sem rede. */
const subscribeHash = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};
const HASHES: Record<string, SharedSpace> = { "#casal": "couple", "#familia": "family" };
const spaceFromLink = () => HASHES[window.location.hash] ?? null;
const SCOPE_LABEL: Record<SharedSpace, string> = { couple: "Do casal", family: "Da família" };

const names = (list: string[]) =>
  new Intl.ListFormat("pt-BR", { style: "long", type: "conjunction" }).format(list);

function audience(view: TodayData, space: SharedSpace | null): string {
  if (!space) return "Só você vê estas listas.";
  const others =
    space === "couple"
      ? view.couple?.partnerName
        ? [view.couple.partnerName]
        : []
      : (view.family?.otherNames ?? []);
  return others.length > 0
    ? `Você e ${names(others)} veem estas listas.`
    : `Quem entrar no espaço ${SHARED_SPACES[space]} verá estas listas.`;
}

export function ListsScreen({ userId }: { userId: string }) {
  const [list, setList] = useState<ListKey>("market");
  const fromLink = useSyncExternalStore(subscribeHash, spaceFromLink, () => null);
  const [chosen, setChosen] = useState<SharedSpace | "mine">();
  const { view, waiting, loading, banner } = useOfflineData(userId);
  const spaces = view ? sharedSpacesIn(view) : [];
  const wanted = chosen === "mine" ? null : (chosen ?? fromLink);
  const space = wanted && spaces.includes(wanted) ? wanted : null;
  const all = (view?.listItems ?? []).filter((item) => spaceOf(item) === space);

  return (
    <>
      <PageHeader title="Listas" />
      {/* Navegação completa: sem rede, o service worker entrega a tela guardada. */}
      <a href="/hoje" className="mb-3 inline-flex min-h-11 items-center gap-2 font-semibold text-brand">
        <ArrowLeft aria-hidden className="size-5" />
        Voltar para Hoje
      </a>
      <SyncBanner {...banner} />
      {view ? (
        <div className="mx-auto flex max-w-2xl flex-col gap-4">
          {spaces.length > 0 && (
            <>
              <Segmented
                label="De quem é a lista"
                options={[
                  { key: "mine", text: "Só minhas" },
                  ...spaces.map((key) => ({ key, text: SCOPE_LABEL[key] })),
                ]}
                selected={space ?? "mine"}
                onSelect={(key) => setChosen(key as SharedSpace | "mine")}
              />
              <p className="text-center text-[13px] text-ink-muted">{audience(view, space)}</p>
            </>
          )}
          <Segmented
            label="Escolher lista"
            options={KEYS.map((key) => ({
              key,
              text: `${LISTS[key]} (${listTotals(itemsOfList(all, key)).openCount})`,
            }))}
            selected={list}
            onSelect={(key) => setList(key as ListKey)}
          />
          {/* A chave descarta o que foi digitado ao trocar de lista. */}
          <AddItemForm key={`${list}-${space}`} list={list} space={space} />
          <Items list={list} items={itemsOfList(all, list)} waiting={waiting} spaces={spaces} />
        </div>
      ) : (
        <EmptyState>
          {loading
            ? "Carregando…"
            : "Ainda não há dados neste aparelho. Conecte-se uma vez para carregar."}
        </EmptyState>
      )}
    </>
  );
}
