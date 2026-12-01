"use client";

import {
  defaultSpace,
  isFixedList,
  LISTS,
  PRICED_LISTS,
  SHARED_SPACES,
  spaceOf,
  type ListKey,
  type SharedSpace,
} from "@aurevo/core";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Dumbbell,
  ListTodo,
  ShoppingBasket,
  Target,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { NewItemForm } from "@/app/(app)/hoje/new-item-form";
import { sharedSpacesIn } from "@/app/(app)/hoje/spaces";
import { NewPlanForm } from "@/app/(app)/treinos/plan-form";
import { AddItemForm, suggestionsFor } from "@/app/(app)/listas/add-item-form";
import { openEntry } from "@/lib/entry-modal";
import { transact } from "@/lib/offline/db";
import { useOfflineData } from "@/lib/offline/use-offline-data";
import { SelectField } from "./fields";
import { Modal } from "./modal";

type Kind = "task" | "expense" | "income" | "item" | "habit" | "plan";
type Local = Exclude<Kind, "expense" | "income">;

const KINDS: { key: Kind; label: string; icon: LucideIcon }[] = [
  { key: "task", label: "Tarefa", icon: ListTodo },
  { key: "expense", label: "Gasto", icon: ArrowUpRight },
  { key: "income", label: "Receita", icon: ArrowDownLeft },
  { key: "item", label: "Item de lista", icon: ShoppingBasket },
  { key: "habit", label: "Hábito ou meta", icon: Target },
  { key: "plan", label: "Ficha de treino", icon: Dumbbell },
];

const TITLES: Record<Local, string> = {
  task: "Nova tarefa",
  habit: "Novo hábito ou meta",
  item: "Novo item de lista",
  plan: "Nova ficha",
};

/** O que a pessoa mais provavelmente quer criar, conforme a tela em que está. */
function likely(path: string): Kind {
  if (path.startsWith("/dinheiro")) return "expense";
  if (path === "/listas") return "item";
  if (path.startsWith("/habitos")) return "habit";
  if (path.startsWith("/treinos")) return "plan";
  return "task";
}

/** O "+": cria qualquer coisa sem sair da tela. */
export function CreateMenu({ path, onClose }: { path: string; onClose: () => void }) {
  const [chosen, setChosen] = useState<Local>();

  if (chosen) {
    return (
      <Modal key={chosen} title={TITLES[chosen]} onClose={onClose}>
        <LocalContent kind={chosen} />
      </Modal>
    );
  }

  const first = likely(path);
  const options = [...KINDS].sort((a, b) => Number(b.key === first) - Number(a.key === first));

  return (
    <Modal key="menu" title="O que você quer criar?" onClose={onClose}>
      <ul className="grid grid-cols-2 gap-2">
        {options.map(({ key, label, icon: Icon }, index) => (
          // A provável ocupa a linha de cima; se sobrar uma sozinha no fim, ela também.
          <li
            key={key}
            className={
              key === first || (index === options.length - 1 && index % 2 === 1)
                ? "col-span-2"
                : undefined
            }
          >
            <button
              type="button"
              onClick={() => {
                if (key === "expense" || key === "income") {
                  onClose();
                  openEntry(key);
                } else {
                  setChosen(key);
                }
              }}
              className={`flex min-h-14 w-full items-center justify-center gap-2 ${key === first ? "button-primary" : "button-ghost"}`}
            >
              <Icon aria-hidden className="size-5 shrink-0" strokeWidth={1.75} />
              {label}
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  );
}

/** De quem é o aparelho: a sessão diz; sem rede, vale o que está guardado nele. */
async function currentUser(): Promise<string | null> {
  try {
    const response = await fetch("/api/session", { cache: "no-store" });
    if (response.status === 401) return null;
    if (response.ok) return ((await response.json()) as { userId: string }).userId;
  } catch {
    // Sem rede: segue com o que o aparelho guarda.
  }
  return (await transact(() => undefined).catch(() => null))?.userId ?? null;
}

const NEEDS_LOGIN = "Não consegui abrir os seus dados. Entre na sua conta e tente de novo.";

/**
 * Tarefas, hábitos e itens são gravados primeiro no aparelho: funcionam sem rede. A ficha de
 * treino ainda precisa de internet para salvar.
 */
function LocalContent({ kind }: { kind: Local }) {
  const [userId, setUserId] = useState<string | null>();

  useEffect(() => {
    let wanted = true;
    void currentUser().then((id) => wanted && setUserId(id));
    return () => {
      wanted = false;
    };
  }, []);

  if (userId === undefined) return <p className="text-ink-muted">Carregando…</p>;
  if (userId === null) return <p role="alert">{NEEDS_LOGIN}</p>;
  return <LocalForm kind={kind} userId={userId} />;
}

function LocalForm({ kind, userId }: { kind: Local; userId: string }) {
  const { view, loading } = useOfflineData(userId);
  const [pickedSpace, setSpace] = useState<SharedSpace | "mine">();
  const [list, setList] = useState<string>("market");

  if (!view) {
    return loading ? (
      <p className="text-ink-muted">Carregando…</p>
    ) : (
      <p role="alert">Este aparelho ainda não tem os seus dados. Conecte-se uma vez para carregar.</p>
    );
  }

  const spaces = sharedSpacesIn(view);

  if (kind === "plan") return <NewPlanForm spaces={spaces} />;

  if (kind !== "item") {
    return (
      <NewItemForm
        kind={kind}
        label={kind === "task" ? "O que precisa fazer" : "Nome do hábito"}
        spaces={spaces}
        people={{ couple: view.couple?.people, family: view.family?.people }}
        initial={defaultSpace(view)}
      />
    );
  }

  const wanted = pickedSpace === "mine" ? null : (pickedSpace ?? defaultSpace(view));
  const space = wanted && spaces.includes(wanted) ? wanted : null;
  const created = (view.lists ?? []).filter((entry) => spaceOf(entry) === space);
  const custom = created.find((entry) => entry.id === list);
  const current = custom || isFixedList(list) ? list : "market";

  return (
    <div className="flex flex-col gap-3">
      {spaces.length > 0 && (
        <SelectField
          label="Quem vê"
          value={space ?? "mine"}
          onChange={(e) => setSpace(e.target.value as SharedSpace | "mine")}
          options={[
            { value: "mine", label: "Só você" },
            ...spaces.map((value) => ({ value, label: SHARED_SPACES[value] })),
          ]}
          data-no-draft
        />
      )}
      <SelectField
        label="Lista"
        value={current}
        onChange={(e) => setList(e.target.value)}
        options={[
          ...Object.entries(LISTS).map(([value, label]) => ({ value, label })),
          ...created.map((entry) => ({ value: entry.id, label: entry.name })),
        ]}
        data-no-draft
      />
      <AddItemForm
        list={current}
        priced={custom ? custom.priced : PRICED_LISTS.includes(current as ListKey)}
        space={space}
        suggest={suggestionsFor(view, current, space)}
      />
    </div>
  );
}
