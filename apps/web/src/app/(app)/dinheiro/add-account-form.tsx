"use client";

import { ACCOUNT_KINDS } from "@aurevo/core";
import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { Field, MoneyField, SelectField } from "@/components/fields";
import { createAccount } from "./actions";
import { CardFields } from "./card-fields";

interface Props {
  operationId: string;
  /** Cartões que podem ter um adicional. */
  mainCards: { id: string; name: string }[];
  /** O tipo já escolhido, como na tela de Cartões. */
  initialKind?: string;
}

export function AddAccountForm({ operationId, mainCards, initialKind = "checking" }: Props) {
  const [kind, setKind] = useState(initialKind);
  const [parent, setParent] = useState("");
  const additional = kind === "credit_card" && Boolean(parent);
  return (
    <ActionForm
      action={async (form) => {
        const result = await createAccount(form);
        // O formulário volta ao primeiro tipo depois de salvar.
        if (!result.error) {
          setKind(initialKind);
          setParent("");
        }
        return result;
      }}
      submitLabel="Adicionar conta"
      successMessage="Conta adicionada."
      initialOperationId={operationId}
    >
      <Field label="Nome" name="name" maxLength={60} required />
      <SelectField
        label="Tipo"
        name="kind"
        value={kind}
        onChange={(e) => setKind(e.target.value)}
        options={Object.entries(ACCOUNT_KINDS).map(([value, label]) => ({ value, label }))}
      />
      {kind === "credit_card" && mainCards.length > 0 && (
        <SelectField
          label="É adicional de outro cartão?"
          name="parent"
          value={parent}
          onChange={(e) => setParent(e.target.value)}
          options={[
            { value: "", label: "Não, tem fatura própria" },
            ...mainCards.map((c) => ({ value: c.id, label: `Adicional de ${c.name}` })),
          ]}
        />
      )}
      <MoneyField label="Saldo de hoje (no cartão, quanto você deve)" name="balance" />
      {additional && (
        <p className="text-[0.8125rem] text-ink-muted">
          Os gastos dele entram na fatura e no limite do cartão principal.
        </p>
      )}
      {kind === "credit_card" && !additional && <CardFields />}
    </ActionForm>
  );
}
