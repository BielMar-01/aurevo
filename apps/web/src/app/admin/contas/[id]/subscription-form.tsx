"use client";

import { ActionForm } from "@/components/action-form";
import { Field, SelectField } from "@/components/fields";
import { setSubscription } from "../../actions";

const STATUS = [
  { value: "trial", label: "Dar período de teste" },
  { value: "courtesy", label: "Dar cortesia" },
  { value: "paused", label: "Pausar" },
  { value: "active", label: "Reativar (ativa)" },
  { value: "canceled", label: "Cancelar" },
];

/** A ação do administrador sobre a assinatura. O motivo é obrigatório e vai para o registro de ações. */
export function SubscriptionForm({ userId, plans, plan }: { userId: string; plans: { id: string; name: string }[]; plan: string }) {
  return (
    <ActionForm action={setSubscription} submitLabel="Aplicar" successMessage="Assinatura atualizada.">
      <input type="hidden" name="user" value={userId} />
      <SelectField label="O que fazer" name="status" options={STATUS} />
      <SelectField label="Plano" name="plan" defaultValue={plan} options={plans.map((p) => ({ value: p.id, label: p.name }))} />
      <Field label="Duração em dias (teste e cortesia; vazio = sem fim)" name="days" type="number" inputMode="numeric" min={1} max={365} />
      <Field label="Motivo (fica no registro)" name="reason" minLength={3} maxLength={200} required autoComplete="off" />
    </ActionForm>
  );
}
