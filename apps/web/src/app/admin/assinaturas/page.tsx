import type { Metadata } from "next";
import Link from "next/link";
import { adminCall, formatDate, requireAdmin, STATUS_LABEL } from "@/lib/server/admin";

export const metadata: Metadata = { title: "Assinaturas" };

interface Row {
  user_id: string;
  name: string;
  email: string;
  plan: string;
  status: string;
  source: string;
  started_at: string;
  ends_at: string | null;
  updated_at: string;
}

const PER_PAGE = 25;
const STATES = ["past_due", "trial", "active", "courtesy", "paused", "canceled"] as const;

export default async function AdminSubscriptionsPage({ searchParams }: { searchParams: Promise<{ estado?: string; p?: string }> }) {
  const supabase = await requireAdmin();
  const params = await searchParams;
  const status = (STATES as readonly string[]).includes(params.estado ?? "") ? params.estado! : null;
  const page = Math.min(Math.max(Math.floor(Number(params.p)) || 1, 1), 10_000);
  const result = await adminCall<{ total: number; rows: Row[] }>(supabase, "admin_subscriptions", {
    p_status: status,
    p_limit: PER_PAGE,
    p_offset: (page - 1) * PER_PAGE,
  });
  const total = Number(result.total);
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const link = (state: string | null, p = 1) => `/admin/assinaturas?${new URLSearchParams({ ...(state ? { estado: state } : {}), ...(p > 1 ? { p: String(p) } : {}) })}`;

  return (
    <>
      <h1 className="font-display text-[40px] leading-[44px] font-semibold">Assinaturas</h1>
      <nav aria-label="Estado" className="mt-3 flex flex-wrap gap-1.5">
        {[null, ...STATES].map((state) => (
          <Link
            key={state ?? "todas"}
            href={link(state)}
            aria-current={state === status ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-full px-4 text-[0.8125rem] font-semibold ${state === status ? "bg-brand text-on-brand" : state === "past_due" ? "bg-warning-soft text-warning" : "bg-surface-300 text-ink-muted"}`}
          >
            {state ? STATUS_LABEL[state] : "Todas"}
          </Link>
        ))}
      </nav>
      <p role="status" className="mt-3 text-ink-muted">
        {total === 0 ? "Nenhuma assinatura neste estado. Quem não tem assinatura está no plano Grátis." : `${total} ${total === 1 ? "assinatura" : "assinaturas"}`}
      </p>
      <ul aria-label="Assinaturas" className="mt-2 grid grid-cols-[minmax(0,1fr)] gap-3">
        {result.rows.map((row) => (
          <li key={row.user_id} className="card">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <h2 className="min-w-0 font-display text-xl font-semibold break-words">
                <Link href={`/admin/contas/${row.user_id}`} className="underline">{row.name}</Link>
              </h2>
              <span className={`text-[0.8125rem] font-semibold ${row.status === "past_due" ? "text-warning" : "text-brand"}`}>
                {row.plan} · {STATUS_LABEL[row.status] ?? row.status}
              </span>
            </div>
            <p className="break-all text-ink-muted">{row.email}</p>
            <p className="text-[0.8125rem] text-ink-muted">
              Desde {formatDate(row.started_at)}{row.ends_at ? ` · até ${formatDate(row.ends_at)}` : ""} · atualizada em {formatDate(row.updated_at)}
            </p>
          </li>
        ))}
      </ul>
      {pages > 1 && (
        <nav aria-label="Páginas" className="mt-4 flex items-center justify-between">
          {page > 1 ? <Link href={link(status, page - 1)} className="button-ghost">Anterior</Link> : <span />}
          <span className="text-ink-muted">Página {page} de {pages}</span>
          {page < pages ? <Link href={link(status, page + 1)} className="button-ghost">Próxima</Link> : <span />}
        </nav>
      )}
    </>
  );
}
