"use client";

import { useState, useTransition } from "react";
import { toggleSharedItem } from "../actions";

export interface SharedItem {
  id: string;
  title: string;
  quantity: string | null;
  done: boolean;
}

const date = (iso: string) => new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", timeZone: "America/Sao_Paulo" }).format(new Date(iso));

/** A lista de quem recebeu o link: ver e, se foi permitido, marcar o que já foi comprado. */
export function SharedList({ token, items, canEdit, expiresAt }: { token: string; items: SharedItem[]; canEdit: boolean; expiresAt: string }) {
  const [done, setDone] = useState(() => new Map(items.map((i) => [i.id, i.done])));
  const [error, setError] = useState<string>();
  const [, start] = useTransition();

  function toggle(id: string, next: boolean) {
    setError(undefined);
    setDone((m) => new Map(m).set(id, next));
    start(async () => {
      const result = await toggleSharedItem(token, id, next);
      if (!result.ok) {
        setDone((m) => new Map(m).set(id, !next));
        setError("Não consegui marcar. O link pode ter vencido; atualize a página.");
      }
    });
  }

  if (items.length === 0) return <p className="mt-4 text-ink-muted">A lista está vazia.</p>;
  return (
    <>
      <p role="alert" className="mt-2 text-negative empty:hidden">{error}</p>
      <ul className="ruled mt-4">
        {items.map((item) => {
          const isDone = done.get(item.id) ?? false;
          return (
            <li key={item.id} className="flex min-h-12 items-center gap-3 py-1">
              {canEdit ? (
                <label className="flex min-h-11 flex-1 items-center gap-3">
                  <input type="checkbox" className="size-6" checked={isDone} onChange={(e) => toggle(item.id, e.target.checked)} />
                  <span className={`min-w-0 break-words ${isDone ? "text-ink-muted line-through" : ""}`}>
                    {item.title}
                    {item.quantity && <span className="text-ink-muted"> · {item.quantity}</span>}
                  </span>
                </label>
              ) : (
                <span className={`min-w-0 break-words ${isDone ? "text-ink-muted line-through" : ""}`}>
                  {item.title}
                  {item.quantity && <span className="text-ink-muted"> · {item.quantity}</span>}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-[0.8125rem] text-ink-muted">
        {canEdit ? "Você pode marcar o que já comprou. " : "Só para ver. "}
        O link vale até {date(expiresAt)}.
      </p>
    </>
  );
}
