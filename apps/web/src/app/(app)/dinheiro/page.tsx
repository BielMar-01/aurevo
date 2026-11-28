import { calculateFreeMoney } from "@aurevo/core";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { FreeMoneyCard } from "@/components/free-money-card";
import { PageHeader } from "@/components/page-header";
import { shortDay } from "@/lib/format-day";
import { loadCouple } from "@/lib/server/couple";
import { loadMoney } from "@/lib/server/money";
import { createClient } from "@/lib/supabase/server";
import { DEMO_FREE_MONEY } from "../hoje/demo-data";
import { PurchaseSimulator } from "./purchase-simulator";
import {
  AccountsSection,
  AdjustmentsSection,
  BillsSection,
  ReceivablesSection,
  TransactionsSection,
} from "./sections";

export const metadata: Metadata = { title: "Dinheiro" };

export default async function MoneyPage() {
  await connection();
  const supabase = await createClient();

  if (!supabase) {
    return (
      <>
        <PageHeader title="Dinheiro" />
        <FreeMoneyCard result={calculateFreeMoney(DEMO_FREE_MONEY)} note="Exemplo fictício." />
      </>
    );
  }

  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  const [money, couple] = await Promise.all([
    loadMoney(supabase, data.claims.sub),
    loadCouple(supabase, data.claims.sub),
  ]);
  const sources = money.accounts.length;

  return (
    <>
      <PageHeader title="Dinheiro" />
      <div className="flex flex-col gap-4">
        {sources === 0 ? (
          // Sem contas não há saldo: melhor não mostrar um número enganoso.
          <p className="card">
            Cadastre sua primeira conta abaixo para a Aurevo calcular o seu dinheiro livre.
          </p>
        ) : (
          <FreeMoneyCard
            result={money.overview}
            // RN-068: de onde vem o número.
            note={`Até ${shortDay(money.overview.until)} · Baseado em ${sources} ${sources === 1 ? "conta cadastrada" : "contas cadastradas"}.`}
            open
          />
        )}
        {sources > 0 && <PurchaseSimulator freeCents={money.overview.freeCents} />}
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <div className="flex flex-col gap-4">
            <AccountsSection {...money} />
            <BillsSection {...money} />
            <ReceivablesSection {...money} />
          </div>
          <div className="flex flex-col gap-4">
            <TransactionsSection {...money} hasPartner={Boolean(couple?.partner)} />
            <AdjustmentsSection {...money} />
          </div>
        </div>
      </div>
    </>
  );
}
