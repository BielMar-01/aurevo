import { SHARED_SPACES } from "@aurevo/core";
import { ChevronLeft, Play } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ConfirmDeleteButton } from "@/components/delete-button";
import { ModalButton } from "@/components/modal";
import { PageHeader } from "@/components/page-header";
import { loadExercises, loadPlans } from "@/lib/server/workouts";
import { pageSession } from "../../../dinheiro/money-session";
import { deletePlan } from "../../actions";
import { EditPlanForm } from "../../plan-form";
import { Sheet } from "./sheet";

export const metadata: Metadata = { title: "Ficha de treino" };

export default async function PlanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await pageSession();
  if (!session) redirect("/treinos");
  const { plans, spaces } = await loadPlans(session.supabase, session.userId);
  const plan = plans.find((entry) => entry.id === id);
  // Excluída, ou deixou de ser compartilhada: volta para a lista.
  if (!plan) redirect("/treinos");
  const exercises = plan.mine ? await loadExercises(session.supabase, session.userId) : [];

  return (
    <>
      <PageHeader title="Treinos" />
      <div className="mx-auto max-w-2xl">
        <Link href="/treinos" className="inline-flex min-h-11 items-center gap-1 font-semibold text-brand">
          <ChevronLeft aria-hidden className="size-5" />
          Fichas
        </Link>
        <h2 className="font-display text-[30px] leading-9 font-semibold break-words">{plan.name}</h2>
        <p className="mb-3 text-[0.8125rem] text-ink-muted">
          {plan.author
            ? `De ${plan.author} · ${SHARED_SPACES[plan.space!]}`
            : plan.space
              ? `Compartilhada com ${SHARED_SPACES[plan.space]}`
              : "Só você"}
        </p>
        {plan.entries.length > 0 && (
          // Navegação completa: sem rede, o service worker entrega a tela de treinar.
          <a href={`/treinos/treinar?ficha=${plan.id}`} className="button-primary mb-3 gap-2">
            <Play aria-hidden className="size-5" />
            Treinar esta ficha
          </a>
        )}
        <Sheet planId={plan.id} entries={plan.entries} mine={plan.mine} exercises={exercises} />
        {plan.mine && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <ModalButton label="Editar ficha" variant="ghost" className="!mt-0">
              <EditPlanForm planId={plan.id} spaces={spaces} name={plan.name} share={plan.space} />
            </ModalButton>
            <ConfirmDeleteButton
              action={deletePlan.bind(null, plan.id)}
              label={`Excluir a ficha ${plan.name}`}
              question={`Excluir a ficha "${plan.name}"? Não dá para desfazer.`}
              text="Excluir ficha"
            />
          </div>
        )}
      </div>
    </>
  );
}
