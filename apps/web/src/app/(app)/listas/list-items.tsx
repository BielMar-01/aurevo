"use client";

/** As linhas de uma lista: cada item, o total e a visão "Todas" que soma os produtos. */
import {
  allListsSummary,
  scaleQuantity,
  groupAllLists,
  formatBRL,
  isFixedList,
  matches,
  listTotals,
  SHOPPING_CATEGORIES,
  sumProducts,
  spaceOf,
  type ArtKey,
  type ListItem,
  type SharedSpace,
} from "@aurevo/core";
import { Square, SquareCheck } from "lucide-react";
import { useState } from "react";
import { Field } from "@/components/fields";
import { Modal } from "@/components/modal";
import { Badge, Heading, Progress } from "@/components/ui";
import { enqueue } from "@/lib/offline/store";
import { deleteItems } from "@/lib/undo";
import { ImageEditor } from "../habitos/art-picker";
import { Picture } from "../habitos/habit-image";
import { EditButton, EditPanel } from "../hoje/edit-panel";
import { DeleteButton, ShareControl, WaitingChip } from "../hoje/item-parts";
import { artFor, BAD_PRICE, readPrice, readQuantity } from "./add-item-form";
import { RecordPurchase } from "./record-purchase";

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
  scale?: number;
}

function ItemRow({ item, priced, waiting, spaces, defer = false, scale }: RowProps) {
  const [editing, setEditing] = useState(false);
  const done = Boolean(item.doneAt);
  const StateIcon = done ? SquareCheck : Square;
  // Um item de lista criada muda de quem vê junto com a lista.
  const canShare = isFixedList(item.list) && spaces.length > 0 && !item.author;
  // Só a exibição muda com as porções; o formulário de editar continua com o que foi escrito.
  const quantity = scale && scale !== 1 ? scaleQuantity(item.quantity, scale).text : item.quantity;
  const details = [quantity, item.author && `por ${item.author}`].filter(Boolean).join(" · ");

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
  /** Porções de uma receita: multiplica as quantidades mostradas (RN-210). 1 ou ausente: como foram escritas. */
  scale?: number;
}

export function Items({ priced, items, waiting, spaces, purchase, filter, heading, scale }: ItemsProps) {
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
      {heading && <Heading level={3}>{heading}</Heading>}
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
      <Progress className="mt-2" label="Itens marcados da lista" value={items.length - totals.openCount} max={items.length} />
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
            scale={scale}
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
export function AllItems({ items, choices, filter }: AllProps) {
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
        <Heading level={3}>
          {products.length === 1 ? "1 produto para comprar" : `${products.length} produtos para comprar`}
        </Heading>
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
            <Badge key={group.key}>
              {group.name}: {listTotals(group.items).openCount}
            </Badge>
          ))}
        </div>
      </section>
    </div>
  );
}
