import type { Metadata } from "next";
import Link from "next/link";
import { adminCall, requireAdmin, STATUS_LABEL, type AdminOverview } from "@/lib/server/admin";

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

      <section aria-labelledby="atencao" className="card mt-6">
        <h2 id="atencao" className="font-display text-2xl font-semibold">Precisa de atenção</h2>
        {Number(o.attention.past_due) + Number(o.attention.ending_7d) + Number(o.attention.unconfirmed_2d) === 0 ? (
          <p className="mt-2 text-ink-muted">Nada pendente agora.</p>
        ) : (
          <ul className="ruled mt-2">
            {Number(o.attention.past_due) > 0 && (
              <li className="py-2">
                <Link href="/admin/assinaturas?estado=past_due" className="flex justify-between font-semibold underline">
                  <span>Pagamento em atraso</span>
                  <span className="tabular-nums">{Number(o.attention.past_due)}</span>
                </Link>
              </li>
            )}
            {Number(o.attention.ending_7d) > 0 && (
              <li className="flex justify-between py-2">
                <span>Teste ou cortesia acabando em 7 dias</span>
                <span className="font-semibold tabular-nums">{Number(o.attention.ending_7d)}</span>
              </li>
            )}
            {Number(o.attention.unconfirmed_2d) > 0 && (
              <li className="flex justify-between py-2">
                <span>E-mail não confirmado há mais de 2 dias</span>
                <span className="font-semibold tabular-nums">{Number(o.attention.unconfirmed_2d)}</span>
              </li>
            )}
          </ul>
        )}
      </section>

      <section aria-labelledby="estados" className="card mt-4">
        <h2 id="estados" className="font-display text-2xl font-semibold">Assinaturas por estado</h2>
        <ul className="ruled mt-2">
          <li className="flex justify-between py-2">
            <span>Grátis (sem assinatura)</span>
            <span className="font-semibold tabular-nums">{Number(o.by_status.free)}</span>
          </li>
          {(["trial", "active", "courtesy", "past_due", "paused", "canceled"] as const).map((state) => (
            <li key={state} className="py-2">
              <Link href={`/admin/assinaturas?estado=${state}`} className="flex justify-between underline">
                <span>{STATUS_LABEL[state]}</span>
                <span className="font-semibold tabular-nums">{Number(o.by_status[state])}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="planos" className="card mt-4">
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
        </Link>{" "}
        <Link href="/admin/relatorios" className="button-ghost">
          Ver os relatórios
        </Link>
      </p>
    </>
  );
}
