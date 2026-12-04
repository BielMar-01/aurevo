import type { Metadata } from "next";
import Link from "next/link";
import { adminCall, formatDateTime, requireAdmin } from "@/lib/server/admin";

export const metadata: Metadata = { title: "Registro de ações" };

interface Row {
  at: string;
  action: string;
  admin: string | null;
  detail: Record<string, unknown>;
}

const PER_PAGE = 50;
const LABEL: Record<string, string> = {
  list_accounts: "Listou contas",
  view_account: "Abriu a ficha de uma conta",
  set_subscription: "Mudou uma assinatura",
  grant_admin: "Deu acesso de administrador",
  revoke_admin: "Retirou acesso de administrador",
  save_plan: "Salvou um plano",
  report: "Abriu os relatórios",
  list_errors: "Abriu as falhas",
};

/** Um resumo sem dados da pessoa: o motivo e o estado, nunca o conteúdo. */
function summary(row: Row) {
  const d = row.detail;
  const parts = [d.status && `estado: ${String(d.status)}`, d.plan && `plano: ${String(d.plan)}`, d.level && `nível: ${String(d.level)}`, d.search && `busca: “${String(d.search)}”`, d.days && `${String(d.days)} dias`, d.reason && `motivo: “${String(d.reason)}”`];
  return parts.filter(Boolean).join(" · ");
}

export default async function AdminLogPage({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const supabase = await requireAdmin();
  const page = Math.min(Math.max(Math.floor(Number((await searchParams).p)) || 1, 1), 10_000);
  const result = await adminCall<{ total: number; rows: Row[] }>(supabase, "admin_log_list", { p_limit: PER_PAGE, p_offset: (page - 1) * PER_PAGE });
  const pages = Math.max(1, Math.ceil(Number(result.total) / PER_PAGE));
  return (
    <>
      <h1 className="font-display text-[40px] leading-[44px] font-semibold">Registro de ações</h1>
      <p className="mt-1 text-ink-muted">Tudo o que os administradores fizeram no painel. Só leitura.</p>
      <ul aria-label="Ações" className="card ruled mt-3">
        {result.rows.map((row) => (
          <li key={`${row.at}-${row.action}-${summary(row)}`} className="py-2">
            <p className="font-semibold">{LABEL[row.action] ?? row.action}</p>
            <p className="text-[0.8125rem] text-ink-muted">{row.admin ?? "administrador removido"} · {formatDateTime(row.at)}{summary(row) ? ` · ${summary(row)}` : ""}</p>
          </li>
        ))}
      </ul>
      {pages > 1 && (
        <nav aria-label="Páginas" className="mt-4 flex items-center justify-between">
          {page > 1 ? <Link href={`/admin/registro?p=${page - 1}`} className="button-ghost">Anterior</Link> : <span />}
          <span className="text-ink-muted">Página {page} de {pages}</span>
          {page < pages ? <Link href={`/admin/registro?p=${page + 1}`} className="button-ghost">Próxima</Link> : <span />}
        </nav>
      )}
    </>
  );
}
