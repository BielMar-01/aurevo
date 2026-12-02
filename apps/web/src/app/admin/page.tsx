import type { Metadata } from "next";
import Link from "next/link";
import { adminCall, requireAdmin, type AdminOverview } from "@/lib/server/admin";

export const metadata: Metadata = { title: "Visão geral" };

function Figure({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <div className="card">
      <p className="text-[0.8125rem] text-ink-muted">{label}</p>
      <p className="font-display text-4xl font-semibold tabular-nums">{value}</p>
      {hint && <p className="text-[0.8125rem] text-ink-muted">{hint}</p>}
    </div>
  );
}

export default async function AdminOverviewPage() {
  const supabase = await requireAdmin();
  const o = await adminCall<AdminOverview>(supabase, "admin_overview");

  return (
    <>
      <h1 className="font-display text-[40px] leading-[44px] font-semibold">Visão geral</h1>
      <div className="stagger mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Figure label="Contas" value={Number(o.accounts)} />
        <Figure label="Novas em 7 dias" value={Number(o.new_7d)} hint={`${Number(o.new_30d)} em 30 dias`} />
        <Figure label="Entraram em 7 dias" value={Number(o.active_7d)} hint="Contas que acessaram a Aurevo" />
        <Figure label="Grupos" value={Number(o.spaces.group)} hint={`${Number(o.spaces.couple)} casais · ${Number(o.spaces.family)} famílias`} />
        <Figure label="Falhas em 24 horas" value={Number(o.errors_24h)} hint="Do aplicativo, para qualquer pessoa" />
      </div>

      <section aria-labelledby="planos" className="card mt-6">
        <h2 id="planos" className="font-display text-2xl font-semibold">
          Contas por plano
        </h2>
        <ul className="ruled mt-2">
          {o.by_plan.map((plan) => (
            <li key={plan.plan} className="flex items-center justify-between py-2">
              <span>{plan.name}</span>
              <span className="font-semibold tabular-nums">{Number(plan.accounts)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[0.8125rem] text-ink-muted">Ainda não há cobrança: todas as contas estão no plano Grátis.</p>
      </section>

      <p className="mt-6">
        <Link href="/admin/contas" className="button-primary">
          Ver as contas
        </Link>
      </p>
    </>
  );
}
