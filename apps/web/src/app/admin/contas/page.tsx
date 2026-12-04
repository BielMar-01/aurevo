import type { Metadata } from "next";
import Link from "next/link";
import {
  ACCOUNTS_PER_PAGE,
  adminCall,
  formatDate,
  formatDateTime,
  requireAdmin,
  STATUS_LABEL,
  type AdminAccount,
} from "@/lib/server/admin";

export const metadata: Metadata = { title: "Contas" };

export default async function AdminAccountsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; p?: string }>;
}) {
  const supabase = await requireAdmin();
  const params = await searchParams;
  const q = (params.q ?? "").trim().slice(0, 80);
  const page = Math.min(Math.max(Math.floor(Number(params.p)) || 1, 1), 10_000);
  const result = await adminCall<{ total: number; rows: AdminAccount[] }>(supabase, "admin_accounts", {
    p_search: q,
    p_limit: ACCOUNTS_PER_PAGE,
    p_offset: (page - 1) * ACCOUNTS_PER_PAGE,
  });
  const total = Number(result.total);
  const pages = Math.max(1, Math.ceil(total / ACCOUNTS_PER_PAGE));
  const link = (p: number) => `/admin/contas?${new URLSearchParams({ ...(q ? { q } : {}), ...(p > 1 ? { p: String(p) } : {}) })}`;

  return (
    <>
      <h1 className="font-display text-[40px] leading-[44px] font-semibold">Contas</h1>
      <form role="search" className="mt-4 flex flex-wrap items-end gap-3">
        <label className="flex min-w-0 flex-1 flex-col gap-1 font-semibold">
          Buscar por e-mail ou nome
          <input className="field font-normal" type="search" name="q" defaultValue={q} maxLength={80} />
        </label>
        <button className="button-primary">Buscar</button>
      </form>

      <p role="status" className="mt-3 text-ink-muted">
        {total === 0 ? "Nenhuma conta encontrada." : `${total} ${total === 1 ? "conta" : "contas"}${q ? ` para “${q}”` : ""}`}
      </p>

      {result.rows.length > 0 && (
        <ul aria-label="Contas" className="mt-2 grid grid-cols-[minmax(0,1fr)] gap-3">
          {result.rows.map((account) => (
            <li key={account.id} className="card">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <h2 className="min-w-0 font-display text-xl font-semibold break-words [overflow-wrap:anywhere]">
                  <Link href={`/admin/contas/${account.id}`} className="underline">{account.name}</Link>
                  {account.is_admin && <span className="ml-2 rounded-full bg-aura px-2 py-0.5 text-[0.6875rem] font-semibold text-on-aura">admin</span>}
                </h2>
                <span className="text-[0.8125rem] font-semibold text-brand">
                  {account.plan} · {STATUS_LABEL[account.status] ?? account.status}
                </span>
              </div>
              <p className="break-all text-ink-muted">{account.email}</p>
              <p className="text-[0.8125rem] text-ink-muted">
                Criada em {formatDate(account.created_at)}
                {" · "}
                {account.last_sign_in_at ? `último acesso ${formatDateTime(account.last_sign_in_at)}` : "ainda não acessou"}
                {!account.confirmed && " · e-mail não confirmado"}
              </p>
            </li>
          ))}
        </ul>
      )}

      {pages > 1 && (
        <nav aria-label="Páginas" className="mt-4 flex items-center justify-between">
          {page > 1 ? (
            <Link href={link(page - 1)} className="button-ghost">
              Anterior
            </Link>
          ) : (
            <span />
          )}
          <span className="text-ink-muted">
            Página {page} de {pages}
          </span>
          {page < pages ? (
            <Link href={link(page + 1)} className="button-ghost">
              Próxima
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </>
  );
}
