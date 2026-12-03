import type { Metadata } from "next";
import { adminCall, formatDateTime, requireAdmin, type AdminError } from "@/lib/server/admin";

export const metadata: Metadata = { title: "Falhas" };

const SOURCE: Record<string, string> = { screen: "Tela", crash: "Travou", sync: "Envio" };

export default async function AdminErrorsPage() {
  const supabase = await requireAdmin();
  const errors = await adminCall<AdminError[]>(supabase, "admin_errors", { p_days: 7 });
  return (
    <>
      <h1 className="font-display text-[40px] leading-[44px] font-semibold">Falhas do aplicativo</h1>
      <p className="mt-2 text-ink-muted">Os últimos 7 dias, agrupadas. Sem nome de ninguém e sem detalhes do que a pessoa guarda.</p>
      {errors.length === 0 ? (
        <p role="status" className="card mt-4 text-ink-muted">
          Nenhuma falha registrada nos últimos 7 dias.
        </p>
      ) : (
        <ul aria-label="Falhas" className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-3">
          {errors.map((error) => (
            <li key={`${error.source}|${error.screen}|${error.message}`} className="card">
              <p className="font-semibold break-words [overflow-wrap:anywhere]">{error.message}</p>
              <p className="text-[0.8125rem] text-ink-muted">
                {SOURCE[error.source] ?? error.source} em <span className="break-all">{error.screen}</span>
              </p>
              <p className="text-[0.8125rem] text-ink-muted">
                {Number(error.occurrences)} {Number(error.occurrences) === 1 ? "vez" : "vezes"} · {Number(error.people)}{" "}
                {Number(error.people) === 1 ? "pessoa" : "pessoas"} · última {formatDateTime(error.last_at)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
