import type { Metadata } from "next";
import { adminCall, requireAdmin, type AdminPlan } from "@/lib/server/admin";

export const metadata: Metadata = { title: "Planos" };

export default async function AdminPlansPage() {
  const supabase = await requireAdmin();
  const plans = await adminCall<AdminPlan[]>(supabase, "admin_plans");
  return (
    <>
      <h1 className="font-display text-[40px] leading-[44px] font-semibold">Planos</h1>
      <ul aria-label="Planos" className="mt-4 grid gap-3">
        {plans.map((plan) => (
          <li key={plan.id} className="card flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-semibold">{plan.name}</h2>
              <p className="text-[0.8125rem] text-ink-muted">{plan.active ? "Disponível" : "Fora de venda"}</p>
            </div>
            <p className="text-right">
              <span className="block font-display text-3xl font-semibold tabular-nums">{Number(plan.accounts)}</span>
              <span className="text-[0.8125rem] text-ink-muted">contas</span>
            </p>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-ink-muted">
        Por enquanto existe só o plano Grátis. Preços, limites e a cobrança entram quando o provedor de
        pagamento for escolhido (veja o desenho em docs/product/administracao-e-assinaturas.md).
      </p>
    </>
  );
}
