"use client";

import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "@aurevo/core";
import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { CheckField, Field, MoneyField, SelectField } from "@/components/fields";
import { createEntry } from "../dinheiro/actions";

const TYPES = [
  { value: "expense", label: "Gasto" },
  { value: "income", label: "Receita" },
  { value: "transfer", label: "Transferência" },
] as const;

type Type = (typeof TYPES)[number]["value"];

interface Props {
  accounts: { id: string; name: string }[];
  today: string;
  operationId: string;
  /** Preenchido quando há com quem fazer o acerto do casal. */
  partnerName?: string;
}

export function EntryForm({ accounts, today, operationId, partnerName }: Props) {
  const [type, setType] = useState<Type>("expense");
  const options = accounts.map((a) => ({ value: a.id, label: a.name }));
  const available = TYPES.filter((t) => t.value !== "transfer" || accounts.length > 1);
  const categories = type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <div className="card mx-auto max-w-xl">
      <fieldset className="mb-4 flex gap-1 rounded-full bg-surface-300 p-1">
        <legend className="sr-only">Tipo de lançamento</legend>
        {available.map((t) => (
          <label
            key={t.value}
            className="flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-full px-2 font-semibold text-ink-muted has-checked:bg-surface-200 has-checked:text-ink has-checked:shadow-sm has-focus-visible:outline-3 has-focus-visible:outline-brand"
          >
            <input
              type="radio"
              className="sr-only"
              name="entry-type"
              checked={type === t.value}
              onChange={() => setType(t.value)}
            />
            {t.label}
          </label>
        ))}
      </fieldset>
      <ActionForm
        action={createEntry}
        submitLabel="Registrar"
        successMessage="Lançamento registrado."
        initialOperationId={operationId}
      >
        <input type="hidden" name="type" value={type} />
        <MoneyField label="Valor (R$)" name="amount" required />
        <SelectField
          label={type === "transfer" ? "De" : "Conta ou cartão"}
          name="account"
          options={options}
        />
        {type === "transfer" ? (
          <>
            <SelectField label="Para" name="to" options={options} defaultValue={accounts[1]?.id} />
            <p className="text-[13px] text-ink-muted">
              Para pagar a fatura, transfira da sua conta para o cartão.
            </p>
          </>
        ) : (
          <>
            <SelectField
              key={type}
              label="Categoria"
              name="category"
              required
              defaultValue=""
              options={[
                { value: "", label: "Escolha…" },
                ...categories.map((value) => ({ value, label: value })),
              ]}
            />
            <Field label="Descrição (opcional)" name="description" maxLength={200} />
          </>
        )}
        <Field label="Data" name="day" type="date" defaultValue={today} max={today} required />
        {type === "expense" && partnerName && (
          <div>
            <CheckField label="Despesa do casal" name="couple" />
            <p className="text-[13px] text-ink-muted">
              Entra no acerto. {partnerName} vê valor, data, categoria e descrição, nunca a sua conta.
            </p>
          </div>
        )}
        {type === "expense" && (
          <details>
            <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-brand">
              Dividir com alguém
            </summary>
            <div className="mt-2 flex flex-col gap-3">
              <Field label="Com quem" name="debtor" maxLength={80} />
              <MoneyField label="Parte dessa pessoa (R$)" name="other" />
              <p className="text-[13px] text-ink-muted">
                O valor todo sai da sua conta. A parte dela fica em “Quem me deve” até você receber.
              </p>
            </div>
          </details>
        )}
      </ActionForm>
    </div>
  );
}
