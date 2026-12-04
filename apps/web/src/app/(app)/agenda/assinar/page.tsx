import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/page-header";
import { pageSession } from "../../dinheiro/money-session";
import { FeedManager } from "./feed-manager";

export const metadata: Metadata = { title: "Assinar o calendário" };

export default async function SubscribePage() {
  const session = await pageSession();
  if (!session) {
    return (
      <>
        <PageHeader title="Assinar o calendário" />
        <EmptyState>Isto aparece aqui quando as contas estiverem ativadas.</EmptyState>
      </>
    );
  }
  const { data, error } = await session.supabase
    .from("calendar_feeds")
    .select("id, created_at")
    .is("revoked_at", null)
    .order("created_at", { ascending: false });
  return (
    <>
      <PageHeader title="Assinar o calendário" />
      <div className="mx-auto max-w-2xl">
        <Link href="/agenda" className="mb-3 inline-flex min-h-11 items-center font-semibold text-brand">← Agenda</Link>
        {error ? (
          <EmptyState>Não consegui carregar. Atualize a página para tentar de novo.</EmptyState>
        ) : (
          <FeedManager feeds={(data ?? []).map((f) => ({ id: f.id as string, createdAt: f.created_at as string }))} />
        )}
      </div>
    </>
  );
}
