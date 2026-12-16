import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { EmptyState, PageHeader } from "@/components/page-header";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Registro de falhas" };

const SOURCES: Record<string, string> = {
  screen: "Erro na tela",
  crash: "Tela não abriu",
  sync: "Sincronização",
};

const when = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});

export default async function ErrorsPage() {
  await connection();
  const supabase = await createClient();
  if (!supabase) redirect("/perfil");
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");

  const [errors, admin] = await Promise.all([
    supabase
      .from("app_errors")
      .select("id, user_id, at, source, screen, message, detail, release, device")
      .order("at", { ascending: false })
      .limit(100),
    supabase.rpc("is_app_admin"),
  ]);
  if (errors.error) throw new Error("errors_unavailable");

  return (
    <>
      <PageHeader title="Registro de falhas" subtitle="O que deu errado neste aparelho." />
      <Link href="/perfil" className="mb-3 inline-flex min-h-11 items-center gap-2 font-semibold text-brand">
        <ArrowLeft aria-hidden className="size-5" />
        Voltar para o Perfil
      </Link>
      <div className="mx-auto flex max-w-2xl flex-col gap-3">
        <p className="card text-ink-muted">
          {admin.data ? "Você vê as falhas de todas as contas. " : "Você vê só as suas falhas. "}
          Guardamos o erro, a tela, a hora e o tipo de aparelho, por até 30 dias. Textos, valores,
          e-mails e códigos são retirados antes de guardar. Entradas e saídas da conta não são
          registradas.
        </p>
        {errors.data.length === 0 ? (
          <EmptyState>Nenhuma falha registrada.</EmptyState>
        ) : (
          <ul aria-label="Falhas" className="flex flex-col gap-3">
            {errors.data.map((entry) => (
              <li key={entry.id} className="card">
                <p className="text-[0.8125rem] text-ink-muted">
                  {when.format(new Date(entry.at))} · {SOURCES[entry.source] ?? entry.source} ·{" "}
                  {entry.screen}
                  {admin.data && entry.user_id !== data.claims.sub && " · outra conta"}
                </p>
                <p className="mt-1 font-semibold break-words">{entry.message}</p>
                <details className="mt-1">
                  <summary className="flex min-h-11 cursor-pointer items-center text-[0.8125rem] font-semibold text-brand">
                    Detalhes
                  </summary>
                  <p className="text-[0.8125rem] text-ink-muted">
                    {entry.device} · versão {entry.release}
                  </p>
                  {entry.detail && (
                    <pre className="mt-2 overflow-x-auto rounded-md bg-surface-300 p-3 text-[0.75rem] whitespace-pre-wrap">
                      {entry.detail}
                    </pre>
                  )}
                </details>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
