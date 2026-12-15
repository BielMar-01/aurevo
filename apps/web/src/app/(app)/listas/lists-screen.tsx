"use client";

import {
  defaultSpace,
  FIXED_LIST_ARTS,
  isFixedList,
  itemsOfList,
  listTotals,
  LISTS,
  PRICED_LISTS,
  SHARED_SPACES,
  spaceOf,
  type ArtKey,
  type ListKey,
  type SharedSpace,
  type TodayData,
} from "@aurevo/core";
import { Plus } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { PageHeader, NoDataState } from "@/components/page-header";
import { SearchBox } from "@/components/search-box";
import { Modal, ModalButton } from "@/components/modal";
import { useOfflineData } from "@/lib/offline/use-offline-data";
import { Art } from "@/components/art";
import { sharedSpacesIn } from "../hoje/spaces";
import { SyncBanner } from "../hoje/sync-banner";
import { ListTabs } from "./list-tabs";
import { AddItemForm, suggestionsFor } from "./add-item-form";
import { RecipeSteps } from "./recipe-steps";
import { RecipePortions } from "./recipe-portions";
import { RecipeToMarket } from "./recipe-to-market";
import { Items, AllItems } from "./list-items";
import { NewListForm, ListOptions } from "./list-options";

const KEYS = Object.keys(LISTS) as ListKey[];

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
  // Porções da receita aberta (RN-210): só de exibição, e volta a 1× ao trocar de lista.
  const [portions, setPortions] = useState<{ list: string; factor: number }>({ list: "", factor: 1 });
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
      <ListTabs current="/listas" />
      <PageHeader title="Minhas" accent="listas" />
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
              {custom?.recipe && (
                <RecipePortions
                  factor={portions.list === custom.id ? portions.factor : 1}
                  onChange={(factor) => setPortions({ list: custom.id, factor })}
                />
              )}
              <Items
                key={`items-${current}-${space}`}
                filter={filter}
                scale={custom?.recipe && portions.list === custom.id ? portions.factor : 1}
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
              {custom?.recipe && (
                <RecipeToMarket
                  key={`market-${custom.id}`}
                  list={custom}
                  ingredients={itemsOfList(all, custom.id)}
                  everything={all}
                  scale={portions.list === custom.id ? portions.factor : 1}
                />
              )}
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
