"use client";

import { ActionForm } from "@/components/action-form";
import { Field, SelectField } from "@/components/fields";
import { grantAdmin } from "../actions";

export function GrantForm() {
  return (
    <ActionForm action={grantAdmin} submitLabel="Dar acesso" successMessage="Acesso concedido.">
      <Field label="E-mail da conta" name="email" type="email" required autoComplete="off" />
      <SelectField
        label="Nível"
        name="level"
        options={[
          { value: "admin", label: "Administrador: vê e atende" },
          { value: "owner", label: "Geral: também edita planos e administradores" },
        ]}
      />
    </ActionForm>
  );
}
