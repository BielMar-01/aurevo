import { Heading } from "@/components/ui";
import { SHARED_SPACES, type SharedSpace } from "@aurevo/core";
import { Fragment } from "react";
import { ActionForm } from "@/components/action-form";
import { SelectField } from "@/components/fields";
import { setDefaultShare } from "./actions";

interface Props {
  /** O que vale hoje, já considerando quem nunca escolheu. */
  current: SharedSpace | "personal";
  spaces: SharedSpace[];
}

/** Onde nasce uma tarefa, um hábito ou um item de lista. */
export function DefaultShare({ current, spaces }: Props) {
  return (
    <section className="card">
      <Heading level={2}>O que é novo</Heading>
      <p className="mt-1 mb-3 text-ink-muted">
        Vale para tarefas, hábitos e itens de lista que você criar daqui em diante. Dá para mudar em
        cada um. O que já existe e o Dinheiro continuam como estão.
      </p>
      <ActionForm action={setDefaultShare} submitLabel="Salvar escolha" successMessage="Escolha salva.">
        {/* A chave fica no campo, para a confirmação não sumir. */}
        <Fragment key={current}>
          <SelectField
            label="Nasce em"
            name="defaultShare"
            defaultValue={current}
            options={[
              ...spaces.map((value) => ({ value, label: SHARED_SPACES[value] })),
              { value: "personal", label: "Só você" },
            ]}
          />
        </Fragment>
      </ActionForm>
    </section>
  );
}
