"use client";

import { SHARED_SPACES, SHEET_LIMITS, type SharedSpace } from "@aurevo/core";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { Field, SelectField } from "@/components/fields";
import { leaveByLink } from "@/lib/modal-history";
import { createPlan, updatePlan } from "./actions";

interface Fields {
  spaces: SharedSpace[];
  name?: string;
  share?: SharedSpace | null;
}

function PlanFields({
  spaces,
  name,
  share,
  group,
  parent,
}: Fields & { group?: boolean; parent?: string }) {
  return (
    <>
      <Field
        label={group ? "Nome da ficha mãe" : parent ? "Nome da subficha" : "Nome da ficha"}
        name="name"
        defaultValue={name}
        maxLength={SHEET_LIMITS.name}
        placeholder={group ? "Ex.: Hipertrofia, 4 dias" : parent ? "Ex.: Ombro" : "Ex.: Treino A, peito e tríceps"}
        autoComplete="off"
        autoFocus
        required
      />
      {group && <input type="hidden" name="group" value="on" />}
      {parent && <input type="hidden" name="parent" value={parent} />}
      {group && (
        <p className="text-[0.8125rem] text-ink-muted">
          A ficha mãe reúne subfichas, como Ombro, Costas ou Tiro. Os exercícios ficam em cada subficha.
        </p>
      )}
      {/* A subficha fica no espaço da mãe. */}
      {!parent && spaces.length > 0 && (
        <SelectField
          label="Quem vê"
          name="share"
          defaultValue={share ?? "mine"}
          options={[
            { value: "mine", label: "Só você" },
            ...spaces.map((value) => ({ value, label: SHARED_SPACES[value] })),
          ]}
        />
      )}
      {!parent && spaces.length > 0 && (
        <p className="text-[0.8125rem] text-ink-muted">
          Numa ficha compartilhada, as outras pessoas veem e podem copiar. Só você muda a sua.
        </p>
      )}
    </>
  );
}

/** A ficha nasce vazia e abre em seguida, para receber os exercícios. group: ficha mãe. parent: subficha de uma mãe. */
export function NewPlanForm({
  spaces,
  group,
  parent,
}: {
  spaces: SharedSpace[];
  group?: boolean;
  parent?: string;
}) {
  const router = useRouter();
  const [firstId] = useState(() => crypto.randomUUID());
  return (
    <ActionForm
      submitLabel={group ? "Criar ficha mãe" : parent ? "Criar subficha" : "Criar ficha"}
      initialOperationId={firstId}
      successMessage={group ? "Ficha mãe criada." : parent ? "Subficha criada." : "Ficha criada."}
      action={async (form) => {
        const result = await createPlan(form);
        if (result.id) {
          // A troca de tela toma o lugar da entrada do modal no histórico.
          leaveByLink();
          router.replace(`/treinos/fichas/${result.id}`);
        }
        return result;
      }}
    >
      <PlanFields spaces={spaces} group={group} parent={parent} />
    </ActionForm>
  );
}

export function EditPlanForm({ planId, ...fields }: { planId: string } & Fields) {
  return (
    <ActionForm submitLabel="Salvar" action={(form) => updatePlan(planId, form)}>
      <PlanFields {...fields} />
    </ActionForm>
  );
}
