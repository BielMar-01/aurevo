"use client";

import { useState } from "react";
import { ActionButton } from "@/components/action-button";
import { ActionForm } from "@/components/action-form";
import { CheckField, Field, SelectField } from "@/components/fields";
import { setIncomeConsent, setSplit } from "./actions";

interface Props {
  spaceId: string;
  partner: string;
  mode: "equal" | "percent" | "income";
  myPercent: number;
  myConsent: boolean;
  partnerConsent: boolean;
}

/** RN-073: meio a meio, uma porcentagem combinada ou proporcional à renda. */
export function SplitForm({ spaceId, partner, mode, myPercent, myConsent, partnerConsent }: Props) {
  const [chosen, setChosen] = useState(mode);
  const missingConsent = chosen === "income" && !(myConsent && partnerConsent);

  return (
    <details className="mt-2">
      <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-brand">
        Como dividir
      </summary>
      <ActionForm action={setSplit} submitLabel="Salvar divisão" successMessage="Divisão salva.">
        <input type="hidden" name="space" value={spaceId} />
        <SelectField
          label="Regra"
          name="mode"
          value={chosen}
          onChange={(e) => setChosen(e.target.value as Props["mode"])}
          options={[
            { value: "equal", label: "Meio a meio" },
            { value: "percent", label: "Porcentagem combinada" },
            { value: "income", label: "Proporcional à renda" },
          ]}
        />
        {chosen === "percent" && (
          <Field
            label="Sua parte, em % (a outra pessoa fica com o resto)"
            name="percent"
            type="number"
            min={0}
            max={100}
            inputMode="numeric"
            defaultValue={myPercent}
            required
          />
        )}
        {chosen === "income" && (
          <p className="text-[0.8125rem] text-ink-muted">
            Usa a média das receitas dos 3 meses anteriores de cada um. A proporção revela quanto um
            ganha em relação ao outro, por isso os dois precisam concordar. Sem receitas
            registradas, vale meio a meio.
          </p>
        )}
        <CheckField label="Aplicar também aos meses que ainda não têm acerto" name="applyOpen" />
        <p className="text-[0.8125rem] text-ink-muted">
          Sem marcar, a nova regra vale só para as próximas despesas. {partner} também pode mudar.
        </p>
      </ActionForm>
      <div className="mt-3 border-t border-line pt-2">
        <p className="text-[0.8125rem] text-ink-muted">
          Usar a renda na divisão: você {myConsent ? "concordou" : "não concordou"}, {partner}{" "}
          {partnerConsent ? "concordou" : "não concordou"}.
        </p>
        <ActionButton
          action={setIncomeConsent.bind(null, spaceId, !myConsent)}
          className="button-ghost mt-2"
        >
          {myConsent ? "Retirar meu consentimento" : "Concordo em usar minha renda"}
        </ActionButton>
        {missingConsent && (
          <p className="mt-2 text-[0.8125rem] text-warning">Falta o consentimento dos dois para salvar esta regra.</p>
        )}
      </div>
    </details>
  );
}
