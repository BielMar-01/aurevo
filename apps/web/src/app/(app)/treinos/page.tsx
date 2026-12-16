import { Heading } from "@/components/ui";
import { SHARED_SPACES } from "@aurevo/core";
import { ChevronRight, FolderOpen } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ModalButton } from "@/components/modal";
import { EmptyState, PageHeader } from "@/components/page-header";
import { loadPlans, type Plan } from "@/lib/server/workouts";
import { pageSession } from "../dinheiro/money-session";
import { NewPlanForm } from "./plan-form";
import { WorkoutTabs } from "./workout-tabs";

export const metadata: Metadata = { title: "Treinos" };

function PlanLine({ plan }: { plan: Plan }) {
  return (
    <Link href={`/treinos/fichas/${plan.id}`} className="flex min-h-14 items-center gap-3 py-2">
      <span className="min-w-0 flex-1">
        <span className="block font-semibold break-words">{plan.name}</span>
        <span className="block text-[0.8125rem] text-ink-muted">
          {plan.entries.length === 0
            ? "Sem exercícios ainda"
            : `${plan.entries.length} ${plan.entries.length === 1 ? "exercício" : "exercícios"}`}
        </span>
      </span>
      <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-muted" />
    </Link>
  );
}

function PlanList({ title, plans, all }: { title: string; plans: Plan[]; all: Plan[] }) {
  // As subfichas aparecem dentro da mãe; só as soltas e as mães ficam na lista.
  const top = plans.filter((plan) => !plan.parentId);
  return (
    <section className="card mb-4 py-3">
      <Heading level={2}>{title}</Heading>
      <ul aria-label={title} className="ruled">
        {top.map((plan) =>
          plan.group ? (
            <li key={plan.id} className="py-2">
              <Link href={`/treinos/fichas/${plan.id}`} className="flex min-h-12 items-center gap-3">
                <FolderOpen aria-hidden className="size-6 shrink-0 text-brand" />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold break-words">{plan.name}</span>
                  <span className="block text-[0.8125rem] text-ink-muted">
                    {(() => {
                      const count = all.filter((child) => child.parentId === plan.id).length;
                      return count === 0 ? "Sem subfichas ainda" : `${count} ${count === 1 ? "subficha" : "subfichas"}`;
                    })()}
                    {plan.space && ` · ${SHARED_SPACES[plan.space]}`}
                    {plan.author && ` · de ${plan.author}`}
                  </span>
                </span>
                <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-muted" />
              </Link>
              <ul aria-label={`Subfichas de ${plan.name}`} className="ml-9 border-l-2 border-line pl-3">
                {all
                  .filter((child) => child.parentId === plan.id)
                  .map((child) => (
                    <li key={child.id}>
                      <PlanLine plan={child} />
                    </li>
                  ))}
              </ul>
            </li>
          ) : (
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
          ),
        )}
      </ul>
    </section>
  );
}

export default async function WorkoutsPage() {
  const session = await pageSession();
  if (!session) {
    return (
      <>
        <PageHeader title="Treinos" subtitle="Fichas, treino e evolução." />
        <EmptyState>Os treinos aparecem aqui quando as contas estiverem ativadas.</EmptyState>
      </>
    );
  }
  const { plans, spaces } = await loadPlans(session.supabase, session.userId);
  const mine = plans.filter((plan) => plan.mine);
  const others = plans.filter((plan) => !plan.mine);

  return (
    <>
      <WorkoutTabs current="/treinos" />
      <PageHeader title="Treinos" subtitle="Fichas, treino e evolução." />
      <div className="mx-auto max-w-2xl">
        {mine.length > 0 ? (
          <PlanList title="Suas fichas" plans={mine} all={plans} />
        ) : (
          <EmptyState>
            Nenhuma ficha ainda. Crie a primeira, como “Treino A”, e adicione os exercícios.
          </EmptyState>
        )}
        {others.length > 0 && <PlanList title="Compartilhadas com você" plans={others} all={plans} />}
        <ModalButton label="Nova ficha" variant="primary">
          <NewPlanForm spaces={spaces} />
        </ModalButton>
        <ModalButton label="Nova ficha mãe (com subfichas)" title="Nova ficha mãe" variant="ghost">
          <NewPlanForm spaces={spaces} group />
        </ModalButton>
      </div>
    </>
  );
}
