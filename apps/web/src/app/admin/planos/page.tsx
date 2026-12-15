import { Heading } from "@/components/ui";
import type { Metadata } from "next";
import { adminCall, requireAdmin, type AdminPlan } from "@/lib/server/admin";
import { PlanForm } from "./plan-form";

export const metadata: Metadata = { title: "Planos" };

export default async function AdminPlansPage() {
  const supabase = await requireAdmin();
  const plans = await adminCall<AdminPlan[]>(supabase, "admin_plans");
  const { data: owner } = await supabase.rpc("is_owner");
  return (
    <>
      <Heading level={1}>Planos</Heading>
      <ul aria-label="Planos" className="mt-4 grid gap-3">
        {plans.map((plan) => (
          <li key={plan.id} className="card flex items-center justify-between gap-3">
            <div>
              <Heading level={2}>{plan.name}</Heading>
              <p className="text-[0.8125rem] text-ink-muted">{plan.active ? "Disponível" : "Fora de venda"}</p>
            </div>
            <p className="text-right">
              <span className="block font-display text-3xl font-semibold tabular-nums">{Number(plan.accounts)}</span>
              <span className="text-[0.8125rem] text-ink-muted">contas</span>
            </p>
          </li>
        ))}
      </ul>
      {owner === true && (
        <section aria-labelledby="editar" className="card mt-4">
          <Heading level={2} id="editar">Editar planos</Heading>
          {plans.map((plan) => (
            <details key={plan.id} className="border-t border-line py-2">
              <summary className="flex min-h-11 cursor-pointer items-center font-semibold">{plan.name}</summary>
              <PlanForm plan={plan} />
            </details>
          ))}
          <details className="border-t border-line py-2">
            <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-brand">Criar um plano</summary>
            <PlanForm />
          </details>
        </section>
      )}
      <p className="mt-4 text-ink-muted">
        Por enquanto existe só o plano Grátis. Preços, limites e a cobrança entram quando o provedor de
        pagamento for escolhido (veja o desenho em docs/product/administracao-e-assinaturas.md).
      </p>
    </>
  );
}
