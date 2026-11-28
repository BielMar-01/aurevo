"use client";

import { MISSION_RECURRENCES } from "@aurevo/core";
import { useState } from "react";
import { ActionButton } from "@/components/action-button";
import { ActionForm } from "@/components/action-form";
import { Field, MoneyField, SelectField } from "@/components/fields";
import { forgetOfflineShell } from "@/lib/offline/service-worker";
import { createMission, enterKidsMode } from "./actions";

export function MissionForm({ child, operationId }: { child: string; operationId: string }) {
  const [type, setType] = useState("extra");
  return (
    <ActionForm
      action={async (form) => {
        const result = await createMission(form);
        if (!result.error) setType("extra");
        return result;
      }}
      submitLabel="Criar missão"
      initialOperationId={operationId}
    >
      <input type="hidden" name="child" value={child} />
      <Field label="Missão" name="title" maxLength={80} required />
      <SelectField
        label="Tipo de missão"
        name="type"
        value={type}
        onChange={(e) => setType(e.target.value)}
        options={[
          { value: "extra", label: "Extra (vale pontos)" },
          { value: "duty", label: "Obrigação (sem pontos)" },
        ]}
      />
      {type === "extra" && (
        <Field label="Pontos" name="points" type="number" min={1} max={100} defaultValue={5} required />
      )}
      <SelectField
        label="Quando"
        name="recurrence"
        options={Object.entries(MISSION_RECURRENCES).map(([value, label]) => ({ value, label }))}
      />
    </ActionForm>
  );
}

export function EnterKidsButton({ memberId, name }: { memberId: string; name: string }) {
  return (
    <ActionButton
      action={async () => {
        const result = await enterKidsMode(memberId);
        if (!result.error) {
          // As telas guardadas para uso sem rede são do responsável: não podem abrir aqui.
          await forgetOfflineShell().catch(() => {});
          // Recarga completa de propósito: nada do responsável fica na memória.
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          window.location.assign("/kids");
        }
        return result;
      }}
      question={`Entrar no modo criança para ${name}? Para voltar, será preciso o seu PIN.`}
    >
      Entrar no modo criança
    </ActionButton>
  );
}

export function RewardForm({ space }: { space: string }) {
  return (
    <>
      <input type="hidden" name="space" value={space} />
      <Field label="Recompensa" name="title" maxLength={80} required />
      <Field label="Preço em pontos" name="cost" type="number" min={1} max={10000} required />
      <MoneyField label="Se for dinheiro, quanto (R$, opcional)" name="money" />
      <p className="text-[13px] text-ink-muted">
        Dinheiro vira só um crédito anotado. Quem paga são vocês, por fora.
      </p>
    </>
  );
}
