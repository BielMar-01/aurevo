import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ConfirmDeleteButton } from "@/components/delete-button";
import { adminCall, formatDate, requireAdmin } from "@/lib/server/admin";
import { revokeAdmin } from "../actions";
import { GrantForm } from "./grant-form";

export const metadata: Metadata = { title: "Administradores" };

interface Row {
  user_id: string;
  name: string;
  email: string;
  level: "admin" | "owner";
  since: string;
}

export default async function AdminAdminsPage() {
  const supabase = await requireAdmin();
  // Só o administrador geral vê esta tela: para os demais, ela "não existe".
  const { data: owner } = await supabase.rpc("is_owner");
  if (owner !== true) notFound();
  const rows = await adminCall<Row[]>(supabase, "admin_admins");
  const { data: me } = await supabase.auth.getClaims();
  return (
    <>
      <h1 className="font-display text-[40px] leading-[44px] font-semibold">Administradores</h1>
      <p className="mt-1 text-ink-muted">Quem pode abrir o painel. Todos precisam da verificação em duas etapas. Mantenha pelo menos duas pessoas de confiança.</p>
      <ul aria-label="Administradores" className="card ruled mt-3">
        {rows.map((row) => (
          <li key={row.user_id} className="flex items-center justify-between gap-3 py-2">
            <span className="min-w-0">
              <span className="block font-semibold break-words">{row.name} <span className="text-[0.8125rem] text-ink-muted">· {row.level === "owner" ? "geral" : "administrador"}</span></span>
              <span className="block break-all text-[0.8125rem] text-ink-muted">{row.email} · desde {formatDate(row.since)}</span>
            </span>
            {row.user_id !== me?.claims.sub && (
              <ConfirmDeleteButton
                action={() => revokeAdmin(row.user_id)}
                label={`Retirar o acesso de ${row.name}`}
                question={`Retirar o acesso de ${row.name} ao painel?`}
                text="Retirar"
              />
            )}
          </li>
        ))}
      </ul>
      <section aria-labelledby="dar" className="card mt-4">
        <h2 id="dar" className="font-display text-2xl font-semibold">Dar acesso</h2>
        <p className="text-ink-muted">A pessoa precisa já ter uma conta. No primeiro acesso ao painel, ela liga a verificação em duas etapas.</p>
        <GrantForm />
      </section>
    </>
  );
}
