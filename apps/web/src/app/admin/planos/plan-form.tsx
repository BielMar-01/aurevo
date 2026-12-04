"use client";

import { ActionForm } from "@/components/action-form";
import { CheckField, Field } from "@/components/fields";
import { savePlan } from "../actions";

/** Criar ou editar um plano: só o administrador geral. O preço entra quando o provedor de pagamento for escolhido. */
export function PlanForm({ plan }: { plan?: { id: string; name: string; active: boolean; sort: number } }) {
  return (
    <ActionForm action={savePlan} submitLabel={plan ? "Salvar o plano" : "Criar o plano"} successMessage={plan ? "Plano salvo." : "Plano criado."}>
      {plan ? <input type="hidden" name="id" value={plan.id} /> : <Field label="Código (letras minúsculas, números e _)" name="id" required pattern="[a-z][a-z0-9_]{1,30}" autoComplete="off" />}
      <Field label="Nome" name="name" maxLength={40} required defaultValue={plan?.name} autoComplete="off" />
      <Field label="Ordem na lista" name="sort" type="number" inputMode="numeric" min={0} max={1000} defaultValue={plan?.sort ?? 0} />
      <CheckField label="Disponível para novas assinaturas" name="active" defaultChecked={plan?.active ?? true} />
    </ActionForm>
  );
}
