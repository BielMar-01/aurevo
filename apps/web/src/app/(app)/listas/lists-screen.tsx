"use client";

import {
  allListsSummary,
  defaultSpace,
  groupAllLists,
  formatBRL,
  FIXED_LIST_ARTS,
  isFixedList,
  itemsOfList,
  matches,
  listTotals,
  LISTS,
  PRICED_LISTS,
  SHARED_SPACES,
  SHOPPING_CATEGORIES,
  sumProducts,
  spaceOf,
  type ArtKey,
  type ListItem,
  type ListKey,
  type SharedSpace,
  type TodayData,
  type UserList,
} from "@aurevo/core";
import { Plus, Square, SquareCheck } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { CheckField, Field } from "@/components/fields";
import { PageHeader, NoDataState } from "@/components/page-header";
import { SearchBox } from "@/components/search-box";
import { Modal, ModalButton } from "@/components/modal";
import { enqueue } from "@/lib/offline/store";
import { useOfflineData } from "@/lib/offline/use-offline-data";
import { deleteItems } from "@/lib/undo";
import { Art } from "@/components/art";
import { ArtGrid, ImageEditor } from "../habitos/art-picker";
import { Picture } from "../habitos/habit-image";
import { EditButton, EditPanel } from "../hoje/edit-panel";
import { DeleteButton, ShareControl, WaitingChip } from "../hoje/item-parts";
import { sharedSpacesIn } from "../hoje/spaces";
import { SyncBanner } from "../hoje/sync-banner";
import { TaskTabs } from "../tarefas/task-tabs";
import {
  AddItemForm,
  artFor,
  BAD_PRICE,
  readPrice,
  readQuantity,
  suggestionsFor,
} from "./add-item-form";
import { RecipeSteps } from "./recipe-steps";
import { RecordPurchase } from "./record-purchase";

const KEYS = Object.keys(LISTS) as ListKey[];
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
        className="min-h-11 max-w-full text-left text-[0.9375rem] font-semibold text-brand tabular-nums"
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

/** A partir da linha de número DEFER_FROM, a lista deixa o navegador pular o que está fora da tela. */
const DEFER_FROM = 30;

interface RowProps {
  item: ListItem;
  defer?: boolean;
  priced: boolean;
  waiting: boolean;
  spaces: SharedSpace[];
}

function ItemRow({ item, priced, waiting, spaces, defer = false }: RowProps) {
  const [editing, setEditing] = useState(false);
  const done = Boolean(item.doneAt);
  const StateIcon = done ? SquareCheck : Square;
  // Um item de lista criada muda de quem vê junto com a lista.
  const canShare = isFixedList(item.list) && spaces.length > 0 && !item.author;
  const details = [item.quantity, item.author && `por ${item.author}`].filter(Boolean).join(" · ");

  return (
    <li className={`py-2 ${defer ? "defer-row" : ""}`}>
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
          {details && <p className="text-[0.8125rem] text-ink-muted">{details}</p>}
          {priced && <Price item={item} />}
          {waiting && (
            <p className="text-[0.8125rem]">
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
              <ImageEditor item={item} noun="item" categories={SHOPPING_CATEGORIES} />
              {canShare && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2">
                  <span className="text-[0.8125rem] text-ink-muted">Quem vê este item</span>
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
  /** Texto para filtrar as linhas. */
  filter?: string;
  /** Título do cartão, como "Ingredientes" numa receita. */
  heading?: string;
}

function Items({ priced, items, waiting, spaces, purchase, filter, heading }: ItemsProps) {
  const totals = listTotals(items);
  // O filtro só esconde linhas: os totais e o "limpar marcados" continuam sendo da lista toda.
  const shown = filter?.trim() ? items.filter((item) => matches(item.title, filter)) : items;
  const checked = items.filter((item) => item.doneAt);

  const clearChecked = () =>
    deleteItems(
      checked.map((item) => item.id),
      checked.length === 1 ? "1 item saiu da lista." : `${checked.length} itens saíram da lista.`,
    );

  if (items.length === 0) return <p className="card text-ink-muted">Lista vazia.</p>;

  return (
    <section className="card">
      {heading && <h2 className="text-[1.0625rem] font-semibold">{heading}</h2>}
      <p className="font-semibold">
        {totals.openCount === 0
          ? "Tudo marcado."
          : totals.openCount === 1
            ? "Falta 1 item"
            : `Faltam ${totals.openCount} itens`}
        {priced && totals.openCents > 0 && ` · ${formatBRL(totals.openCents)} estimado`}
      </p>
      {priced && (totals.doneCents > 0 || totals.openWithoutPrice > 0) && (
        <p className="text-[0.8125rem] text-ink-muted">
          {[
            totals.doneCents > 0 && `Marcados: ${formatBRL(totals.doneCents)}`,
            totals.openWithoutPrice > 0 && `sem preço: ${totals.openWithoutPrice}`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}
      {shown.length === 0 && (
        <p role="status" className="mt-2 text-ink-muted">
          Nenhum item com esse texto.
        </p>
      )}
      <ul className="ruled mt-2">
        {shown.map((item, index) => (
          <ItemRow
            key={item.id}
            defer={index >= DEFER_FROM}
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

interface AllProps {
  items: ListItem[];
  choices: { key: string; name: string; priced: boolean; icon: ArtKey | null }[];
  filter?: string;
}

/**
 * "Todas as listas": a soma dos produtos que faltam comprar, de todas as listas do grupo.
 * 1 chocolate no brigadeiro e 2 no pavê aparecem como 3 chocolates, com as listas de onde vêm.
 */
function AllItems({ items, choices, filter }: AllProps) {
  const groups = groupAllLists(items, choices);
  const summary = allListsSummary(groups);
  const anyPriced = groups.some((group) => choices.find((choice) => choice.key === group.key)?.priced);
  const query = filter?.trim();
  const products = sumProducts(items, choices).filter((product) => !query || matches(product.title, query));

  if (summary.itemCount === 0) return <p className="card text-ink-muted">Nenhuma lista tem itens ainda.</p>;

  return (
    <div className="flex flex-col gap-4">
      <section className="card" aria-label="Resumo de todas as listas">
        <p className="font-semibold">
          {summary.openCount === 0
            ? "Tudo marcado"
            : summary.openCount === 1
              ? "Falta 1 item"
              : `Faltam ${summary.openCount} itens`}
          {` em ${summary.lists === 1 ? "1 lista" : `${summary.lists} listas`}`}
        </p>
        <p className="text-[0.8125rem] text-ink-muted">
          {[
            `${summary.itemCount} ${summary.itemCount === 1 ? "item" : "itens"} no total`,
            anyPriced && summary.openCents > 0 && `${formatBRL(summary.openCents)} estimado`,
            anyPriced && summary.doneCents > 0 && `marcados: ${formatBRL(summary.doneCents)}`,
            anyPriced && summary.openWithoutPrice > 0 && `sem preço: ${summary.openWithoutPrice}`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </section>
      <section className="card" aria-label="Produtos somados">
        <h2 className="text-[1.0625rem] font-semibold">
          {products.length === 1 ? "1 produto para comprar" : `${products.length} produtos para comprar`}
        </h2>
        <p className="text-[0.8125rem] text-ink-muted">O mesmo produto de várias listas aparece uma vez, com a quantidade somada.</p>
        {products.length === 0 ? (
          <p role="status" className="mt-2 text-ink-muted">
            {query ? "Nenhum produto com esse texto." : "Nada falta comprar."}
          </p>
        ) : (
          <ul className="ruled mt-2">
            {products.map((product) => (
              <li key={product.key} className="flex flex-wrap items-center gap-1 py-2">
                <button
                  type="button"
                  aria-label={`Marcar tudo como comprado: ${product.title}`}
                  onClick={() => {
                    const doneAt = new Date().toISOString();
                    for (const item of product.items) {
                      void enqueue({ id: crypto.randomUUID(), itemId: item.id, type: "setDone", doneAt });
                    }
                  }}
                  className="flex size-11 shrink-0 items-center justify-center rounded-md text-brand"
                >
                  <Square aria-hidden className="size-6" />
                </button>
                <Picture
                  id={product.items[0]!.id}
                  image={product.items.find((item) => item.image)?.image}
                  art={artFor(product.title, product.items.find((item) => item.image)?.image)}
                  className="mr-1 size-11"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold break-words">
                    {product.title} <span className="text-brand tabular-nums">· {product.quantity}</span>
                  </p>
                  <p className="text-[0.8125rem] text-ink-muted">
                    {[
                      `em ${product.lists.map((list) => list.name).join(", ")}`,
                      product.priceCents !== null && `${formatBRL(product.priceCents)} estimado`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-[0.8125rem] text-ink-muted">Para mudar um item, abra a lista dele.</p>
        <div className="mt-1 flex flex-wrap gap-2">
          {groups.map((group) => (
            <span key={group.key} className="rounded-full bg-surface-300 px-3 py-1 text-[0.8125rem] font-semibold">
              {group.name}: {listTotals(group.items).openCount}
            </span>
          ))}
        </div>
      </section>
    </div>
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
  options: { key: string; text: string; icon?: ArtKey | null }[];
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
          className={`inline-flex min-h-11 max-w-full items-center gap-2 rounded-full px-4 font-semibold break-words ${option.key === selected ? "bg-brand text-on-brand" : "bg-surface-300 text-ink"}`}
        >
          {option.icon && <Art name={option.icon} className="size-6" />}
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
  const [filter, setFilter] = useState("");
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
  const current = list === "all" || custom || isFixedList(list) ? list : "market";
  const everything = current === "all";
  const priced = custom ? custom.priced : PRICED_LISTS.includes(current as ListKey);
  const choices = [
    ...KEYS.map((key) => ({ key: key as string, name: LISTS[key] as string })),
    ...created.map((entry) => ({ key: entry.id, name: entry.name })),
  ];
  const iconOf = (key: string): ArtKey | null =>
    created.find((entry) => entry.id === key)?.icon ?? FIXED_LIST_ARTS[key] ?? null;
  const pricedOf = (key: string) => {
    const own = created.find((entry) => entry.id === key);
    return own ? own.priced : PRICED_LISTS.includes(key as ListKey);
  };

  return (
    <>
      <PageHeader title="Tarefas" />
      <TaskTabs current="/listas" />
      <SyncBanner {...banner} />
      {view ? (
        <div className="mx-auto flex max-w-2xl flex-col gap-4">
          {/* Navegação completa: a tela é do servidor e precisa de rede. */}
          <a href="/listas/compartilhar" className="flex min-h-11 items-center font-semibold text-brand">
            Compartilhar uma lista por link, sem precisar de conta
          </a>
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
              <p className="text-center text-[0.8125rem] text-ink-muted">{audience(view, space)}</p>
            </>
          )}
          <ListPicker
            options={[
              { key: "all", text: `Todas (${listTotals(all).openCount})` },
              ...choices.map(({ key, name }) => ({
                key,
                icon: iconOf(key),
                text: `${name} (${listTotals(itemsOfList(all, key)).openCount})`,
              })),
            ]}
            selected={current}
            onSelect={(key) => {
              setCreating(false);
              setFilter("");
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
          {everything ? (
            <>
              {all.length > 3 && <SearchBox label="Buscar em todas as listas" value={filter} onChange={setFilter} />}
              <AllItems
                items={all}
                choices={choices.map((choice) => ({ ...choice, priced: pricedOf(choice.key), icon: iconOf(choice.key) }))}
                filter={filter}
              />
            </>
          ) : (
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
                  suggest={suggestionsFor(view, current, space)}
                />
              </ModalButton>
              {itemsOfList(all, current).length > 3 && (
                <SearchBox label="Buscar nesta lista" value={filter} onChange={setFilter} />
              )}
              <Items
                key={`items-${current}-${space}`}
                filter={filter}
                heading={custom?.recipe ? "Ingredientes" : undefined}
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
              {custom?.recipe && <RecipeSteps key={`steps-${custom.id}`} list={custom} />}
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
          )}
        </div>
      ) : (
        <NoDataState loading={loading} />
      )}
    </>
  );
}
