"use client";

import { Heading } from "@/components/ui";
import { firstSteps, WELCOME_CHOICES, type TodayData } from "@aurevo/core";
import { Check, Circle } from "lucide-react";
import { useState } from "react";
import { CheckField } from "@/components/fields";
import { Modal } from "@/components/modal";
import { rememberProfile, sync } from "@/lib/offline/store";
import { finishWelcome, hideFirstSteps } from "./welcome-actions";

/** Tudo certo: sem rede não dá para salvar, e a recepção espera. */
const OFFLINE = "Sem conexão. Tente de novo quando a internet voltar.";

/**
 * A recepção de quem acabou de chegar: escolhe o que quer acompanhar. Fechar sem escolher deixa
 * tudo à mostra e não pergunta de novo.
 */
export function WelcomeModal({ name }: { name?: string }) {
  const [open, setOpen] = useState(true);
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  async function done(chosen?: string[]) {
    setSaving(true);
    setError(undefined);
    try {
      const result = await finishWelcome(chosen);
      if (result.error) {
        setError(result.error);
        setSaving(false);
        return;
      }
      // Hoje abre com o que está no aparelho: sem isto, um bloco escondido apareceria por um
      // instante antes da sincronização.
      await rememberProfile({
        welcomed: true,
        ...(result.hidden ? { hiddenToday: result.hidden as TodayData["hiddenToday"] } : {}),
      });
      setOpen(false);
      void sync();
    } catch {
      setError(OFFLINE);
      setSaving(false);
    }
  }

  if (!open) return null;
  return (
    // Fechar de qualquer jeito é uma escolha: vale como "deixar tudo à mostra".
    <Modal title={`Boas-vindas à Aurevo${name ? `, ${name}` : ""}`} onClose={() => void done()}>
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (saving) return;
          const form = new FormData(event.currentTarget);
          void done(form.getAll("choice").map(String));
        }}
      >
        <p>O que você quer acompanhar por aqui? Você muda isso depois, em Configurações.</p>
        <fieldset className="flex flex-col" data-no-draft>
          <legend className="sr-only">O que acompanhar</legend>
          {WELCOME_CHOICES.map((choice) => (
            <CheckField key={choice.key} label={choice.label} name="choice" value={choice.key} defaultChecked />
          ))}
        </fieldset>
        <p className="text-[0.8125rem] text-ink-muted">
          Para dividir tarefas, listas e contas com outra pessoa, use Espaços.
        </p>
        <button className="button-primary" disabled={saving}>
          {saving ? "Salvando…" : "Começar"}
        </button>
        {error && (
          <p role="alert" className="text-negative">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}

/** Os primeiros passos: cada um se marca sozinho, e dá para dispensar o cartão. */
export function FirstSteps({ data }: { data: TodayData }) {
  const [gone, setGone] = useState(false);
  const steps = firstSteps(data);
  if (gone) return null;
  const left = steps.filter((step) => !step.done).length;

  return (
    <section aria-label="Primeiros passos" className="sticky-note mb-4">
      <Heading level={2}>Primeiros passos</Heading>
      <p className="font-display text-lg">
        {left === 1 ? "Falta 1 passo." : `Faltam ${left} passos.`}
      </p>
      <ul className="mt-2">
        {steps.map((step) => (
          <li key={step.key}>
            {/* Navegação completa: sem rede, o service worker entrega a tela guardada. */}
            <a href={step.href} className="flex min-h-11 items-center gap-3">
              {step.done ? (
                <Check aria-hidden className="size-5 shrink-0" strokeWidth={3} />
              ) : (
                <Circle aria-hidden className="size-5 shrink-0" />
              )}
              <span className={step.done ? "line-through opacity-70" : "font-semibold"}>
                {step.label}
                <span className="sr-only">{step.done ? ", feito" : ", ainda não feito"}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="min-h-11 font-semibold underline"
        onClick={() => {
          setGone(true);
          // O aparelho já sabe, mesmo que a pessoa recarregue antes da sincronização.
          void rememberProfile({ checklistHidden: true });
          void hideFirstSteps().then(() => sync());
        }}
      >
        Dispensar
      </button>
    </section>
  );
}
