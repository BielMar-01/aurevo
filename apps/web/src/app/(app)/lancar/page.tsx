import { todayInSaoPaulo } from "@aurevo/core";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { randomUUID } from "node:crypto";
import { EmptyState, PageHeader } from "@/components/page-header";
import { loadCouple } from "@/lib/server/couple";
import { activeAccounts, loadAccounts, loadCategories } from "@/lib/server/money";
import { createClient } from "@/lib/supabase/server";
import { EntryForm } from "./entry-form";

export const metadata: Metadata = { title: "Lançar" };

export default async function LaunchPage() {
  await connection();
  const supabase = await createClient();

  if (!supabase) {
    return (
      <>
        <PageHeader title="Lançar" />
        <EmptyState>Entre com uma conta para registrar lançamentos.</EmptyState>
      </>
    );
  }

  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  const [accounts, categories, couple] = await Promise.all([
    loadAccounts(supabase, data.claims.sub).then(activeAccounts),
    loadCategories(supabase, data.claims.sub),
    loadCouple(supabase, data.claims.sub),
  ]);

  return (
    <>
      <PageHeader title="Lançar" aside={<Link href="/dinheiro" className="font-semibold text-brand underline">Ver Dinheiro</Link>} />
      {accounts.length === 0 ? (
        <EmptyState>
          Antes de lançar, cadastre uma conta em{" "}
          <Link href="/dinheiro" className="font-semibold text-brand underline">
            Dinheiro
          </Link>
          .
        </EmptyState>
      ) : (
        <EntryForm
          accounts={accounts.map(({ id, name, kind }) => ({ id, name, card: kind === "credit_card" }))}
          categories={categories}
          today={todayInSaoPaulo()}
          operationId={randomUUID()}
          partnerName={couple?.partner?.name}
        />
      )}
    </>
  );
}
