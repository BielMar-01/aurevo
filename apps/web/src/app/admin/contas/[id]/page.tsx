import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { adminCall, formatDate, formatDateTime, requireAdmin, STATUS_LABEL, type AdminPlan } from "@/lib/server/admin";
import { SubscriptionForm } from "./subscription-form";

export const metadata: Metadata = { title: "Conta" };

interface Account {
  id: string;
  name: string;
  email: string;
  created_at: string;
  last_sign_in_at: string | null;
  confirmed: boolean;
  admin_level: string | null;
  plan: string;
  plan_name: string;
  subscription: { status: string; source: string; started_at: string; ends_at: string | null; updated_at: string; provider_ref: string | null } | null;
  active_days_30: number;
  spaces: string[];
  history: { at: string; action: string; admin: string | null; detail: { plan?: string; status?: string; reason?: string; ends_at?: string | null } }[];
}

const SPACE = { couple: "Casal", family: "Família", group: "Grupo" } as Record<string, string>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export default async function AdminAccountPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const supabase = await requireAdmin();
  const account = await adminCall<Account | null>(supabase, "admin_account", { p_id: id });
  if (!account) notFound();
  const plans = (await adminCall<AdminPlan[]>(supabase, "admin_plans")).filter((p) => p.active || p.id === "free");
  const status = account.subscription?.status ?? "free";

  return (
    <>
      <Link href="/admin/contas" className="inline-flex min-h-11 items-center font-semibold text-brand">← Contas</Link>
      <h1 className="font-display text-[40px] leading-[44px] font-semibold break-words">
        {account.name}
        {account.admin_level && <span className="ml-2 rounded-full bg-aura px-2 py-0.5 align-middle text-[0.6875rem] font-semibold text-on-aura">{account.admin_level === "owner" ? "admin geral" : "admin"}</span>}
      </h1>
      <p className="break-all text-ink-muted">{account.email}</p>

      <section aria-labelledby="dados" className="card mt-4">
        <h2 id="dados" className="font-display text-2xl font-semibold">Dados da conta</h2>
        <dl className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-[auto_1fr]">
          <dt className="text-ink-muted">Criada em</dt><dd>{formatDate(account.created_at)}</dd>
          <dt className="text-ink-muted">Último acesso</dt><dd>{account.last_sign_in_at ? formatDateTime(account.last_sign_in_at) : "ainda não acessou"}</dd>
          <dt className="text-ink-muted">E-mail</dt><dd>{account.confirmed ? "confirmado" : "não confirmado"}</dd>
          <dt className="text-ink-muted">Dias ativos (30 dias)</dt><dd>{Number(account.active_days_30)}</dd>
          <dt className="text-ink-muted">Espaços</dt><dd>{account.spaces.length ? account.spaces.map((s) => SPACE[s] ?? s).join(", ") : "só o pessoal"}</dd>
        </dl>
        <p className="mt-2 text-[0.8125rem] text-ink-muted">Só metadados. O que a pessoa guarda no aplicativo não aparece aqui.</p>
      </section>

      <section aria-labelledby="assinatura" className="card mt-4">
        <h2 id="assinatura" className="font-display text-2xl font-semibold">Assinatura</h2>
        <p className="mt-1">
          <b>{account.plan_name}</b> · {status === "free" ? "sem assinatura (Grátis)" : (STATUS_LABEL[status] ?? status)}
          {account.subscription?.ends_at && ` · até ${formatDate(account.subscription.ends_at)}`}
        </p>
        {account.subscription && (
          <p className="text-[0.8125rem] text-ink-muted">
            Origem: {account.subscription.source === "paid" ? "paga" : account.subscription.source === "trial" ? "teste" : "cortesia"} · desde {formatDate(account.subscription.started_at)} · atualizada em {formatDate(account.subscription.updated_at)}
          </p>
        )}
        <h3 className="mt-4 font-semibold">Mudar</h3>
        <SubscriptionForm userId={account.id} plans={plans} plan={account.plan} />
      </section>

      <section aria-labelledby="historico" className="card mt-4">
        <h2 id="historico" className="font-display text-2xl font-semibold">Histórico de ações</h2>
        {account.history.length === 0 ? (
          <p className="mt-2 text-ink-muted">Nenhuma ação do painel sobre esta conta.</p>
        ) : (
          <ul className="ruled mt-2">
            {account.history.map((item) => (
              <li key={item.at} className="py-2">
                <p>{STATUS_LABEL[item.detail.status ?? ""] ?? item.detail.status} · {item.detail.plan}</p>
                <p className="text-[0.8125rem] text-ink-muted">“{item.detail.reason}” · {item.admin ?? "administrador removido"} · {formatDateTime(item.at)}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
