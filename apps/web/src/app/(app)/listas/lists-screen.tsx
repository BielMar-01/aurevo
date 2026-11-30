"use client";

import {
  defaultSpace,
  formatBRL,
  isFixedList,
  itemsOfList,
  listTotals,
  LISTS,
  parseBRL,
  PRICED_LISTS,
  SHARED_SPACES,
  SHOPPING_ARTS,
  spaceOf,
  suggestPurchases,
  suggestShoppingArt,
  type ArtKey,
  type BoughtItem,
  type ListItem,
  type ListKey,
  type SharedSpace,
  type TodayData,
  type UserList,
} from "@aurevo/core";
import { Plus, Square, SquareCheck } from "lucide-react";
import { useRef, useState, useSyncExternalStore } from "react";
import { CheckField, Field } from "@/components/fields";
import { EmptyState, PageHeader } from "@/components/page-header";
import { Art } from "@/components/art";
import { Modal, ModalButton, useModal } from "@/components/modal";
import { enqueue } from "@/lib/offline/store";
import { useOfflineData } from "@/lib/offline/use-offline-data";
import { deleteItems } from "@/lib/undo";
import { ImageEditor } from "../habitos/art-picker";
import { Picture } from "../habitos/habit-image";
import { EditButton, EditPanel } from "../hoje/edit-panel";
import { DeleteButton, ShareControl, WaitingChip } from "../hoje/item-parts";
import { sharedSpacesIn } from "../hoje/spaces";
import { SyncBanner } from "../hoje/sync-banner";
import { TaskTabs } from "../tarefas/task-tabs";
import { RecordPurchase } from "./record-purchase";

const KEYS = Object.keys(LISTS) as ListKey[];
const BAD_PRICE = "Escreva o preço assim: 12,50";

/** Vazio é "sem preço"; null é um texto que não dá para ler como preço. */
function readPrice(text: string): { cents: number | undefined } | null {
  if (!text.trim()) return { cents: undefined };
  const cents = parseBRL(text);
  return cents === null || cents < 0 ? null : { cents };
}

/** A ilustração escolhida ou, sem escolha, a sugerida pelo nome. */
const artFor = (title: string, image?: string | null): ArtKey | null =>
  image?.startsWith("art:") ? (image.slice(4) as ArtKey) : suggestShoppingArt(title);

interface AddItemProps {
  list: string;
  priced: boolean;
  space: SharedSpace | null;
  /** O que dá para repetir com um toque, conforme o que a pessoa digita. */
  suggest: (typed: string) => BoughtItem[];
}

const readQuantity = (values: FormData) => {
  const quantity = String(values.get("quantity") ?? "").trim();
  return quantity ? { quantity } : {};
};

function AddItemForm({ list, priced, space, suggest }: AddItemProps) {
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
      ...(bought.image ? { art: bought.image.slice(4) as ArtKey } : {}),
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
          <p className="text-[13px] text-ink-muted">Comprados antes: toque para pôr na lista.</p>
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
        <button type="button" className="button-ghost w-full" onClick={modal.close}>
          Concluir
        </button>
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

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setEditing(true)}
        aria-label={`Preço de ${item.title}: ${item.priceCents === null ? "sem preço" : formatBRL(item.priceCents)}. Alterar`}
        className="min-h-11 max-w-full text-left text-[15px] font-semibold text-brand tabular-nums"
      >
        {item.priceCents === null ? "Pôr preço" : formatBRL(item.priceCents)}
      </button>
      {editing && (
        <Modal title={`Preço de ${item.title}`} onClose={() => setEditing(false)}>
          <form onSubmit={submit} className="flex flex-col gap-3">
            <label className="flex flex-col gap-1 font-semibold">
              Preço (R$)
              <input
                className="field font-normal"
                name="price"
                aria-label={`Novo preço de ${item.title}`}
                defaultValue={current}
                inputMode="decimal"
                placeholder="0,00"
                autoComplete="off"
              />
            </label>
            <button className="button-primary">Salvar preço</button>
            {error && (
              <p role="alert" className="text-negative">
                {error}
              </p>
            )}
          </form>
        </Modal>
      )}
    </>
  );
}

interface RowProps {
  item: ListItem;
  priced: boolean;
  waiting: boolean;
  spaces: SharedSpace[];
}

function ItemRow({ item, priced, waiting, spaces }: RowProps) {
  const [editing, setEditing] = useState(false);
  const done = Boolean(item.doneAt);
  const StateIcon = done ? SquareCheck : Square;
  // Um item de lista criada muda de quem vê junto com a lista.
  const canShare = isFixedList(item.list) && spaces.length > 0 && !item.author;
  const details = [item.quantity, item.author && `por ${item.author}`].filter(Boolean).join(" · ");

  return (
    <li className="py-2">
      <div className="flex flex-wrap items-center gap-1">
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
          className="flex size-11 shrink-0 items-center justify-center rounded-md text-brand"
        >
          <StateIcon aria-hidden className={`size-6 ${done ? "animate-pop" : ""}`} />
        </button>
        <Picture
          id={item.id}
          image={item.image}
          art={artFor(item.title, item.image)}
          className={`mr-1 size-11 ${done ? "opacity-50" : ""}`}
        />
        <div className="min-w-0 flex-1">
          <p className={`break-words ${done ? "text-ink-muted line-through" : "font-semibold"}`}>
            {item.title}
          </p>
          {details && <p className="text-[13px] text-ink-muted">{details}</p>}
          {priced && <Price item={item} />}
          {waiting && (
            <p className="text-[13px]">
              <WaitingChip />
            </p>
          )}
        </div>
        <EditButton label={`Editar: ${item.title}`} open={editing} onClick={() => setEditing(!editing)} />
        {item.canDelete !== false && (
          <DeleteButton itemId={item.id} label={`Excluir: ${item.title}`} done={`Excluído: ${item.title}`} />
        )}
      </div>
      {editing && (
        <EditPanel
          itemId={item.id}
          kind="list_item"
          title={item.title}
          read={readQuantity}
          onClose={() => setEditing(false)}
          extra={
            <>
              <ImageEditor item={item} noun="item" arts={SHOPPING_ARTS} />
              {canShare && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2">
                  <span className="text-[13px] text-ink-muted">Quem vê este item</span>
                  <ShareControl itemId={item.id} title={item.title} current={spaceOf(item)} spaces={spaces} />
                </div>
              )}
            </>
          }
        >
          <Field label="Quantidade (opcional)" name="quantity" maxLength={20} defaultValue={item.quantity ?? ""} />
        </EditPanel>
      )}
    </li>
  );
}

interface ItemsProps {
  priced: boolean;
  items: ListItem[];
  waiting: Set<string>;
  spaces: SharedSpace[];
  /** Para registrar a compra; ausente na lista de desejos. */
  purchase?: { userId: string; list: string; listName: string; partnerName?: string | null };
}

function Items({ priced, items, waiting, spaces, purchase }: ItemsProps) {
  const totals = listTotals(items);
  const checked = items.filter((item) => item.doneAt);

  const clearChecked = () =>
    deleteItems(
      checked.map((item) => item.id),
      checked.length === 1 ? "1 item saiu da lista." : `${checked.length} itens saíram da lista.`,
    );

  if (items.length === 0) return <p className="card text-ink-muted">Lista vazia.</p>;

  return (
    <section className="card">
      <p className="font-semibold">
        {totals.openCount === 0
          ? "Tudo marcado."
          : totals.openCount === 1
            ? "Falta 1 item"
            : `Faltam ${totals.openCount} itens`}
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
      <ul className="ruled mt-2">
        {items.map((item) => (
          <ItemRow
            key={item.id}
            item={item}
            priced={priced}
            waiting={waiting.has(item.id)}
            spaces={spaces}
          />
        ))}
      </ul>
      {checked.length > 0 && (
        <>
          <button type="button" onClick={() => void clearChecked()} className="button-ghost mt-3">
            Limpar marcados ({checked.length})
          </button>
          {purchase && <RecordPurchase {...purchase} checked={checked} priced={priced} />}
        </>
      )}
    </section>
  );
}

function NewListForm({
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
      ...(space ? { to: space } : {}),
    });
    if (!saved) return setError("Não consegui criar a lista. Tente de novo.");
    onDone(itemId);
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <Field label="Nome da lista" name="name" maxLength={40} required autoFocus />
      <CheckField label="Os itens podem ter preço" name="priced" />
      <p className="text-[13px] text-ink-muted">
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

function ListOptions({ list, items, spaces, onMoved }: ListOptionsProps) {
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
              <span className="w-full text-[13px] text-ink-muted">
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

function ListPicker({
  options,
  selected,
  onSelect,
  onNew,
}: {
  options: { key: string; text: string }[];
  selected: string;
  onSelect: (key: string) => void;
  onNew: () => void;
}) {
  return (
    <div role="group" aria-label="Escolher lista" className="flex flex-wrap gap-2">
      {options.map((option) => (
        <button
          key={option.key}
          type="button"
          aria-pressed={option.key === selected}
          onClick={() => onSelect(option.key)}
          className={`min-h-11 max-w-full rounded-full px-4 font-semibold break-words ${option.key === selected ? "bg-brand text-on-brand" : "bg-surface-300 text-ink"}`}
        >
          {option.text}
        </button>
      ))}
      <button
        type="button"
        onClick={onNew}
        className="inline-flex min-h-11 items-center gap-1 rounded-full border border-line-strong px-4 font-semibold text-brand"
      >
        <Plus aria-hidden className="size-4" />
        Nova lista
      </button>
    </div>
  );
}

export function ListsScreen({ userId }: { userId: string }) {
  const [list, setList] = useState<string>("market");
  const [creating, setCreating] = useState(false);
  const fromLink = useSyncExternalStore(subscribeHash, spaceFromLink, () => null);
  const [chosen, setChosen] = useState<SharedSpace | "mine">();
  const { view, waiting, loading, banner } = useOfflineData(userId);
  const spaces = view ? sharedSpacesIn(view) : [];
  const wanted = chosen === "mine" ? null : (chosen ?? fromLink ?? (view && defaultSpace(view)));
  const space = wanted && spaces.includes(wanted) ? wanted : null;
  const all = (view?.listItems ?? []).filter((item) => spaceOf(item) === space);
  const created = (view?.lists ?? []).filter((entry) => spaceOf(entry) === space);
  const custom = created.find((entry) => entry.id === list);
  // Lista excluída ou de outro grupo: volta para o Mercado.
  const current = custom || isFixedList(list) ? list : "market";
  const priced = custom ? custom.priced : PRICED_LISTS.includes(current as ListKey);
  const choices = [
    ...KEYS.map((key) => ({ key: key as string, name: LISTS[key] as string })),
    ...created.map((entry) => ({ key: entry.id, name: entry.name })),
  ];

  return (
    <>
      <PageHeader title="Tarefas" />
      <TaskTabs current="/listas" />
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
          <ListPicker
            options={choices.map(({ key, name }) => ({
              key,
              text: `${name} (${listTotals(itemsOfList(all, key)).openCount})`,
            }))}
            selected={current}
            onSelect={(key) => {
              setCreating(false);
              setList(key);
            }}
            onNew={() => setCreating(true)}
          />
          {creating && (
            <Modal title="Nova lista" onClose={() => setCreating(false)}>
              <NewListForm
                key={String(space)}
                space={space}
                onDone={(id) => {
                  setCreating(false);
                  if (id) setList(id);
                }}
              />
            </Modal>
          )}
          <>
              {/* A chave fecha o modal ao trocar de lista. */}
              <ModalButton
                key={`${current}-${space}`}
                label="Adicionar item"
                title={`Novo item: ${choices.find((choice) => choice.key === current)!.name}`}
                variant="primary"
                className="w-full"
              >
                <AddItemForm
                  list={current}
                  priced={priced}
                  space={space}
                  suggest={(typed) =>
                    // Desejos não se compram de novo.
                    current === "wishes"
                      ? []
                      : suggestPurchases({
                          history: view.bought ?? [],
                          items: view.listItems ?? [],
                          list: current,
                          space,
                          typed,
                        })
                  }
                />
              </ModalButton>
              <Items
                key={`items-${current}-${space}`}
                priced={priced}
                items={itemsOfList(all, current)}
                waiting={waiting}
                spaces={spaces}
                purchase={
                  current === "wishes"
                    ? undefined
                    : {
                        userId,
                        list: current,
                        listName: choices.find((choice) => choice.key === current)!.name,
                        partnerName: space === "couple" ? view.couple?.partnerName : null,
                      }
                }
              />
              {custom && (
                <ListOptions
                  key={custom.id}
                  list={custom}
                  items={itemsOfList(all, custom.id)}
                  spaces={spaces}
                  onMoved={(to) => setChosen(to ?? "mine")}
                />
              )}
          </>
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
