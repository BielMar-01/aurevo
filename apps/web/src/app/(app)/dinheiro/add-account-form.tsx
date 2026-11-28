"use client";

import { ACCOUNT_KINDS } from "@aurevo/core";
import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { Field, MoneyField, SelectField } from "@/components/fields";
import { createAccount } from "./actions";
import { CardFields } from "./card-fields";

export function AddAccountForm({ operationId }: { operationId: string }) {
  const [kind, setKind] = useState("checking");
  return (
    <ActionForm
      action={async (form) => {
        const result = await createAccount(form);
        // O formulário volta ao primeiro tipo depois de salvar.
        if (!result.error) setKind("checking");
        return result;
      }}
      submitLabel="Adicionar conta"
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
      <MoneyField label="Saldo de hoje (no cartão, quanto você deve)" name="balance" />
      {kind === "credit_card" && <CardFields />}
    </ActionForm>
  );
}
