"use client";

import { formatBRL, todayInSaoPaulo, type ListItem } from "@aurevo/core";
import { Receipt } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { CheckField, Field, MoneyField, SelectField } from "@/components/fields";
import type { MoneySummary } from "@/lib/money-summary";
import { deleteItems } from "@/lib/undo";
import { createEntry } from "../dinheiro/actions";

const OFFLINE = "Registrar no Dinheiro precisa de internet. Os itens marcados continuam na lista.";

/** A categoria que mais combina com cada lista fixa; a pessoa pode trocar. */
const CATEGORY_OF: Record<string, string> = { market: "Mercado", house: "Moradia" };

type State =
  | { kind: "closed"; done?: string }
  | { kind: "loading" }
  | { kind: "failed"; message: string }
  | { kind: "open"; summary: MoneySummary; operationId: string };

interface Props {
  userId: string;
  list: string;
  listName: string;
  /** Os itens marcados, que fazem a compra. */
  checked: ListItem[];
  priced: boolean;
  /** Numa lista do casal, com a outra pessoa: dá para entrar no acerto. */
  partnerName?: string | null;
}

/** RN-045: ao terminar a compra, o total vai para Dinheiro, se a pessoa quiser. Só online. */
export function RecordPurchase({ userId, list, listName, checked, priced, partnerName }: Props) {
  const [state, setState] = useState<State>({ kind: "closed" });
  const estimate = checked.reduce((sum, item) => sum + (item.priceCents ?? 0), 0);
  const unpriced = checked.filter((item) => item.priceCents === null).length;

  async function open() {
    setState({ kind: "loading" });
    try {
      const response = await fetch("/api/money", { cache: "no-store" });
      if (!response.ok) throw new Error(String(response.status));
      const summary = (await response.json()) as MoneySummary;
      // Outra pessoa entrou neste aparelho: o dinheiro não é desta tela.
      if (summary.userId !== userId) throw new Error("wrong_user");
      setState({ kind: "open", summary, operationId: crypto.randomUUID() });
    } catch {
      setState({
        kind: "failed",
        message: navigator.onLine ? "Não consegui abrir o seu dinheiro. Tente de novo." : OFFLINE,
      });
    }
  }

  if (state.kind !== "open") {
    return (
      <div className="mt-3 flex flex-col items-start gap-2">
        <button
          type="button"
          className="button-primary inline-flex items-center gap-2"
          disabled={state.kind === "loading"}
          onClick={() => void open()}
        >
          <Receipt aria-hidden className="size-5" />
          {state.kind === "loading" ? "Abrindo…" : "Registrar a compra no Dinheiro"}
        </button>
        <p role="status" className="font-semibold text-positive empty:hidden">
          {state.kind === "closed" && state.done}
        </p>
        {state.kind === "failed" && (
          <p role="alert" className="text-negative">
            {state.message}
          </p>
        )}
      </div>
    );
  }

  const { accounts, categories, today } = state.summary;
  if (accounts.length === 0) {
    return (
      <p className="mt-3">
        <Link href="/dinheiro" className="font-semibold text-brand underline">
          Cadastre uma conta
        </Link>{" "}
        para registrar compras no Dinheiro.
      </p>
    );
  }

  return (
    <section aria-label="Registrar a compra" className="mt-3 rounded-md border border-line-strong p-3">
      <h3 className="font-display text-xl font-semibold">Registrar a compra</h3>
      {priced && estimate > 0 && (
        <p className="mb-2 text-[13px] text-ink-muted">
          O valor é a soma dos preços estimados dos marcados
          {unpriced > 0 && ` (${unpriced} sem preço)`}. Troque pelo total da nota.
        </p>
      )}
      <ActionForm
        submitLabel="Registrar gasto"
        initialOperationId={state.operationId}
        action={async (form) => {
          const remove = form.get("remove") === "on";
          let result;
          try {
            result = await createEntry(form);
          } catch {
            return { error: OFFLINE };
          }
          if (result.error) return result;
          setState({ kind: "closed", done: "Compra registrada no Dinheiro." });
          if (remove) {
            await deleteItems(
              checked.map((item) => item.id),
              "Compra registrada no Dinheiro. Os marcados saíram da lista.",
            );
          }
          return result;
        }}
      >
        <input type="hidden" name="type" value="expense" />
        <MoneyField
          label="Total da compra (R$)"
          name="amount"
          required
          defaultValue={estimate > 0 ? formatBRL(estimate).replace("R$", "").trim() : ""}
        />
        <SelectField
          label="Pago com"
          name="account"
          options={accounts.map((a) => ({ value: a.id, label: a.name }))}
        />
        <SelectField
          label="Categoria"
          name="category"
          defaultValue={
            categories.includes(CATEGORY_OF[list] ?? "") ? CATEGORY_OF[list] : (categories[0] ?? "")
          }
          options={categories.map((value) => ({ value, label: value }))}
        />
        <Field label="Descrição" name="description" maxLength={200} defaultValue={`Compra: ${listName}`} />
        <Field label="Data" name="day" type="date" defaultValue={today} max={todayInSaoPaulo()} required />
        {partnerName && (
          <div>
            <CheckField label="Despesa do casal" name="couple" defaultChecked />
            <p className="text-[13px] text-ink-muted">
              Entra no acerto. {partnerName} vê valor, data, categoria e descrição, nunca a sua conta.
            </p>
          </div>
        )}
        <CheckField label="Tirar os marcados da lista" name="remove" defaultChecked />
      </ActionForm>
      <button type="button" className="button-ghost mt-2" onClick={() => setState({ kind: "closed" })}>
        Cancelar
      </button>
    </section>
  );
}
