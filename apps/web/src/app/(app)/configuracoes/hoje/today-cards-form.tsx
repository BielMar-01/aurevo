"use client";

import { TODAY_CARDS, type TodayCard } from "@aurevo/core";
import { Fragment } from "react";
import { ActionForm } from "@/components/action-form";
import { CheckField } from "@/components/fields";
import { rememberHiddenToday } from "@/lib/offline/store";
import { saveTodayCards } from "../actions";

const CARDS = Object.keys(TODAY_CARDS) as TodayCard[];

export function TodayCardsForm({ hidden }: { hidden: string[] }) {
  return (
    <ActionForm
      submitLabel="Salvar escolhas"
      successMessage="Escolhas salvas."
      action={async (form) => {
        const result = await saveTodayCards(form);
        if (!result.error) {
          // Hoje abre com o que está no aparelho: sem isto, um bloco escondido apareceria por um
          // instante antes da sincronização.
          const shown = new Set(form.getAll("card").map(String));
          await rememberHiddenToday(CARDS.filter((card) => !shown.has(card)));
        }
        return result;
      }}
    >
      {/* A chave fica nos campos, para a confirmação não sumir. */}
      <Fragment key={hidden.join()}>
        {CARDS.map((card) => (
          <div key={card}>
            <CheckField
              label={TODAY_CARDS[card].label}
              name="card"
              value={card}
              defaultChecked={!hidden.includes(card)}
            />
            <p className="pl-8 text-[0.8125rem] text-ink-muted">{TODAY_CARDS[card].hint}</p>
          </div>
        ))}
      </Fragment>
    </ActionForm>
  );
}
