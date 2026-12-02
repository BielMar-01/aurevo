import { SHARED_SPACES } from "@aurevo/core";
import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ModalButton } from "@/components/modal";
import { EmptyState, PageHeader } from "@/components/page-header";
import { loadPlans, type Plan } from "@/lib/server/workouts";
import { pageSession } from "../dinheiro/money-session";
import { NewPlanForm } from "./plan-form";
import { WorkoutTabs } from "./workout-tabs";

export const metadata: Metadata = { title: "Treinos" };

function PlanList({ title, plans }: { title: string; plans: Plan[] }) {
  return (
    <section className="card mb-4 py-3">
      <h2 className="font-display text-2xl font-semibold">{title}</h2>
      <ul aria-label={title} className="ruled">
        {plans.map((plan) => (
          <li key={plan.id}>
            <Link
              href={`/treinos/fichas/${plan.id}`}
              className="flex min-h-14 items-center gap-3 py-2"
            >
              <span className="min-w-0 flex-1">
                <span className="block font-semibold break-words">{plan.name}</span>
                <span className="block text-[0.8125rem] text-ink-muted">
                  {plan.entries.length === 0
                    ? "Sem exercícios ainda"
                    : `${plan.entries.length} ${plan.entries.length === 1 ? "exercício" : "exercícios"}`}
                  {plan.space && ` · ${SHARED_SPACES[plan.space]}`}
                  {plan.author && ` · de ${plan.author}`}
                </span>
              </span>
              <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-muted" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default async function WorkoutsPage() {
  const session = await pageSession();
  if (!session) {
    return (
      <>
        <PageHeader title="Treinos" />
        <EmptyState>Os treinos aparecem aqui quando as contas estiverem ativadas.</EmptyState>
      </>
    );
  }
  const { plans, spaces } = await loadPlans(session.supabase, session.userId);
  const mine = plans.filter((plan) => plan.mine);
  const others = plans.filter((plan) => !plan.mine);

  return (
    <>
      <PageHeader title="Treinos" />
      <div className="mx-auto max-w-2xl">
        <WorkoutTabs current="/treinos" />
        {mine.length > 0 ? (
          <PlanList title="Suas fichas" plans={mine} />
        ) : (
          <EmptyState>
            Nenhuma ficha ainda. Crie a primeira, como “Treino A”, e adicione os exercícios.
          </EmptyState>
        )}
        {others.length > 0 && <PlanList title="Compartilhadas com você" plans={others} />}
        <ModalButton label="Nova ficha" variant="primary">
          <NewPlanForm spaces={spaces} />
        </ModalButton>
      </div>
    </>
  );
}
