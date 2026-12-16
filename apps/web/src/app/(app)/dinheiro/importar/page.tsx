import { todayInSaoPaulo } from "@aurevo/core";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { activeAccounts, loadAccounts, loadCategories, loadCategoryHints } from "@/lib/server/money";
import { pageSession } from "../money-session";
import { MoneyTabs } from "../money-tabs";
import { ImportScreen } from "./import-screen";
import { Heading } from "@/components/ui";

export const metadata: Metadata = { title: "Importar extrato" };

export default async function ImportPage() {
  const session = await pageSession();
  if (!session) redirect("/dinheiro");
  const { supabase, userId } = session;
  const [accounts, categories, hints] = await Promise.all([
    loadAccounts(supabase, userId).then(activeAccounts),
    loadCategories(supabase, userId),
    loadCategoryHints(supabase, userId),
  ]);

  return (
    <>
      <MoneyTabs current="/dinheiro/importar" />
      <PageHeader title="Dinheiro" subtitle="Traga o extrato do banco para cá." />
      <div className="mx-auto max-w-2xl">
        <Heading level={2}>Importar extrato</Heading>
        <ImportScreen
          accounts={accounts.map(({ id, name, kind }) => ({ id, name, card: kind === "credit_card" }))}
          categories={categories}
          hints={hints}
          today={todayInSaoPaulo()}
        />
      </div>
    </>
  );
}
