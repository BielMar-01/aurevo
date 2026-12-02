"use client";

import { MISSION_RECURRENCES, type Mission } from "@aurevo/core";
import { useState } from "react";
import { ActionButton } from "@/components/action-button";
import { ActionForm } from "@/components/action-form";
import { Field, MoneyField, SelectField } from "@/components/fields";
import { announceKidsLock } from "@/components/kids-lock-watcher";
import { clearKidsData } from "@/lib/offline/kids-store";
import { forgetOfflineShell } from "@/lib/offline/service-worker";
import { rememberToResume, unsubscribeDevice } from "@/lib/push/client";
import { forgetDevice } from "../../../avisos/actions";
import { createMission, enterKidsMode, updateMission } from "./actions";

interface MissionFormProps {
  child: string;
  /** Preenchida ao editar. */
  mission?: Mission;
  operationId?: string;
}

export function MissionForm({ child, mission, operationId }: MissionFormProps) {
  const initial = mission && mission.points === 0 ? "duty" : "extra";
  const [type, setType] = useState(initial);
  return (
    <ActionForm
      action={async (form) => {
        const result = await (mission ? updateMission(form) : createMission(form));
        if (!result.error && !mission) setType("extra");
        return result;
      }}
      submitLabel={mission ? "Salvar missão" : "Criar missão"}
      successMessage={mission ? "Missão atualizada." : "Missão criada."}
      initialOperationId={operationId}
    >
      <input type="hidden" name="child" value={child} />
      {mission && <input type="hidden" name="mission" value={mission.id} />}
      <Field label="Missão" name="title" maxLength={80} defaultValue={mission?.title} required />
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
        <Field label="Pontos" name="points" type="number" min={1} max={100} defaultValue={mission?.points || 5} required />
      )}
      <SelectField
        label="Quando"
        name="recurrence"
        defaultValue={mission?.recurrence}
        options={Object.entries(MISSION_RECURRENCES).map(([value, label]) => ({ value, label }))}
      />
    </ActionForm>
  );
}

export function EnterKidsButton({ memberId, name }: { memberId: string; name: string }) {
  return (
    <ActionButton
      action={async () => {
        // A criança não recebe avisos. Desliga antes de travar, que depois a ação não passa.
        const endpoint = await unsubscribeDevice().catch(() => null);
        if (endpoint) {
          rememberToResume(true);
          await forgetDevice(endpoint).catch(() => {});
        }
        const result = await enterKidsMode(memberId);
        if (!result.error) {
          // Um perfil nunca herda o que ficou de outro, e as outras abas travam junto.
          clearKidsData();
          announceKidsLock();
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
      <p className="text-[0.8125rem] text-ink-muted">
        Dinheiro vira só um crédito anotado. Quem paga são vocês, por fora.
      </p>
    </>
  );
}
