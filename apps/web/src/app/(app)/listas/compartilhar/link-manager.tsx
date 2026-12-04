"use client";

import { useState, useTransition } from "react";
import { CopyBox } from "@/components/copy-box";
import { SelectField } from "@/components/fields";
import { createListLink, revokeListLink, type LinkResult } from "./actions";

export interface ListOption {
  value: string;
  label: string;
}
export interface ActiveLink {
  id: string;
  label: string;
  canEdit: boolean;
  expiresAt: string;
}

const date = (iso: string) => new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", timeZone: "America/Sao_Paulo" }).format(new Date(iso));

/** Cria e desliga os links de lista. O endereço aparece só na hora de criar. */
export function LinkManager({ options, active }: { options: ListOption[]; active: ActiveLink[] }) {
  const [result, setResult] = useState<LinkResult>({});
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();

  return (
    <>
      <section aria-label="Novo link" className="card mb-4 flex flex-col gap-3 py-3">
        <h2 className="font-display text-2xl font-semibold">Novo link</h2>
        <p className="text-ink-muted">
          Quem receber o link abre só esta lista, sem precisar de conta. Você escolhe por quanto tempo vale e pode desligar quando quiser.
        </p>
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            setError(undefined);
            setResult({});
            start(async () => {
              const next = await createListLink(form);
              if (next.error) setError(next.error);
              else setResult(next);
            });
          }}
        >
          <SelectField label="Qual lista" name="list" options={options} />
          <SelectField label="Vale por" name="days" defaultValue="7" options={[{ value: "1", label: "1 dia" }, { value: "7", label: "7 dias" }, { value: "30", label: "30 dias" }]} />
          <label className="flex min-h-11 items-center gap-3 font-semibold">
            <input type="checkbox" name="edit" className="size-6" />
            Quem abrir pode marcar o que já comprou
          </label>
          {error && <p role="alert" className="font-semibold text-negative">{error}</p>}
          <button type="submit" className="button-primary" disabled={pending}>
            {pending ? "Criando…" : "Criar o link"}
          </button>
        </form>
        {result.path && <CopyBox path={result.path} label="Link criado" />}
      </section>

      <section aria-label="Links ativos" className="card py-3">
        <h2 className="font-display text-2xl font-semibold">Links ativos</h2>
        {active.length === 0 ? (
          <p className="text-ink-muted">Nenhum link ativo.</p>
        ) : (
          <ul className="ruled">
            {active.map((link) => (
              <li key={link.id} className="flex items-center justify-between gap-2 py-2">
                <span className="min-w-0 break-words">
                  <strong>{link.label}</strong>
                  <span className="block text-[0.8125rem] text-ink-muted">
                    {link.canEdit ? "Pode marcar" : "Só ver"} · vale até {date(link.expiresAt)}
                  </span>
                </span>
                <button
                  type="button"
                  disabled={pending}
                  aria-label={`Desligar o link de ${link.label}`}
                  onClick={() => start(async () => void (await revokeListLink(link.id)))}
                  className="min-h-11 px-3 font-semibold text-negative underline"
                >
                  Desligar
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
