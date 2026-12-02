"use client";

import Link from "next/link";
import { useRef } from "react";
import { ActionButton } from "@/components/action-button";
import { CheckField } from "@/components/fields";
import { acceptInvite } from "../../espacos/actions";

interface Props {
  code: string;
  label: string;
  /** RN-023: o que dá para compartilhar já ao entrar. Tudo começa desmarcado. */
  categories?: string[];
}

export function AcceptInvite({ code, label, categories = [] }: Props) {
  const choices = useRef<HTMLFormElement>(null);
  return (
    <div className="flex flex-wrap gap-2">
      {categories.length > 0 && (
        <form ref={choices} className="w-full" onSubmit={(e) => e.preventDefault()}>
          <details>
            <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-brand">
              Escolher o que compartilhar (opcional)
            </summary>
            <fieldset>
              <legend className="text-[0.8125rem] text-ink-muted">
                Só o total do mês das categorias marcadas, sem os lançamentos. Dá para mudar depois.
              </legend>
              <div className="flex flex-wrap gap-x-5">
                {categories.map((category) => (
                  <CheckField key={category} label={category} name="share" value={`summary:${category}`} />
                ))}
              </div>
            </fieldset>
            <CheckField
              label="Permitir usar minha renda para dividir despesas"
              name="share"
              value="income_for_split"
            />
          </details>
        </form>
      )}
      <ActionButton
        action={async () => {
          const keys = choices.current
            ? new FormData(choices.current).getAll("share").map(String)
            : [];
          const result = await acceptInvite(code, keys);
          if (!result.error) {
            // Recarga completa de propósito: as telas passam a incluir o Casal.
            // eslint-disable-next-line @next/next/no-location-assign-relative-destination
            window.location.assign("/espacos");
          }
          return result;
        }}
      >
        {label}
      </ActionButton>
      <Link href="/hoje" className="button-ghost">
        Agora não
      </Link>
    </div>
  );
}
