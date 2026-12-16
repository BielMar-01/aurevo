import { SHARED_SPACES } from "@aurevo/core";
import { ChevronLeft, ChevronRight, Play } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ConfirmDeleteButton } from "@/components/delete-button";
import { ModalButton } from "@/components/modal";
import { PageHeader } from "@/components/page-header";
import { loadExercisePhotoIds, loadExercises, loadPlans } from "@/lib/server/workouts";
import { pageSession } from "../../../dinheiro/money-session";
import { deletePlan } from "../../actions";
import { EditPlanForm, NewPlanForm } from "../../plan-form";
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
  const exercises = plan.mine && !plan.group ? await loadExercises(session.supabase, session.userId) : [];
  // As fotos são da pessoa, mesmo numa ficha de outra.
  const photos = plan.group ? [] : await loadExercisePhotoIds(session.supabase).catch(() => []);
  const parent = plan.parentId ? plans.find((entry) => entry.id === plan.parentId) : undefined;
  const children = plan.group ? plans.filter((entry) => entry.parentId === plan.id) : [];

  return (
    <>
      <PageHeader title="Treinos" subtitle="Fichas, treino e evolução." />
      <div className="mx-auto max-w-2xl">
        <Link
          href={parent ? `/treinos/fichas/${parent.id}` : "/treinos"}
          className="inline-flex min-h-11 items-center gap-1 font-semibold text-brand"
        >
          <ChevronLeft aria-hidden className="size-5" />
          {parent ? parent.name : "Fichas"}
        </Link>
        <h2 className="font-display text-[30px] leading-9 font-semibold break-words">{plan.name}</h2>
        <p className="mb-3 text-[0.8125rem] text-ink-muted">
          {plan.group ? "Ficha mãe · " : parent ? `Subficha de ${parent.name} · ` : ""}
          {plan.author
            ? `De ${plan.author} · ${SHARED_SPACES[plan.space!]}`
            : plan.space
              ? `Compartilhada com ${SHARED_SPACES[plan.space]}`
              : "Só você"}
        </p>
        {plan.group && (
          <>
            <ul aria-label={`Subfichas de ${plan.name}`} className="card ruled mb-3 py-1">
              {children.length === 0 && (
                <li className="py-3 text-ink-muted">
                  Nenhuma subficha ainda. Crie uma para cada treino, como Ombro, Costas ou Tiro.
                </li>
              )}
              {children.map((child) => (
                <li key={child.id}>
                  <Link href={`/treinos/fichas/${child.id}`} className="flex min-h-14 items-center gap-3 py-2">
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold break-words">{child.name}</span>
                      <span className="block text-[0.8125rem] text-ink-muted">
                        {child.entries.length === 0
                          ? "Sem exercícios ainda"
                          : `${child.entries.length} ${child.entries.length === 1 ? "exercício" : "exercícios"}`}
                      </span>
                    </span>
                    <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-muted" />
                  </Link>
                </li>
              ))}
            </ul>
            {plan.mine && (
              <ModalButton label="Nova subficha" title={`Nova subficha de ${plan.name}`} variant="primary">
                <NewPlanForm spaces={spaces} parent={plan.id} />
              </ModalButton>
            )}
          </>
        )}
        {!plan.group && plan.entries.length > 0 && (
          // Navegação completa: sem rede, o service worker entrega a tela de treinar.
          <a href={`/treinos/treinar?ficha=${plan.id}`} className="button-primary mb-3 gap-2">
            <Play aria-hidden className="size-5" />
            Treinar esta ficha
          </a>
        )}
        {!plan.group && <Sheet planId={plan.id} entries={plan.entries} mine={plan.mine} exercises={exercises} photos={photos} />}
        {plan.mine && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <ModalButton label="Editar ficha" variant="ghost" className="!mt-0">
              <EditPlanForm planId={plan.id} spaces={spaces} name={plan.name} share={plan.space} />
            </ModalButton>
            <ConfirmDeleteButton
              action={deletePlan.bind(null, plan.id)}
              label={`Excluir a ficha ${plan.name}`}
              question={
                plan.group
                  ? `Excluir a ficha mãe "${plan.name}" e as ${children.length} subfichas dela? Não dá para desfazer.`
                  : `Excluir a ficha "${plan.name}"? Não dá para desfazer.`
              }
              text="Excluir ficha"
            />
          </div>
        )}
      </div>
    </>
  );
}
