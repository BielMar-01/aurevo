import { calculateFreeMoney } from "@aurevo/core";
import type { Metadata } from "next";
import { AlertList } from "@/components/alert-list";
import { EntryButtons } from "@/components/entry-buttons";
import { ModalButton } from "@/components/modal";
import { FreeMoneyCard } from "@/components/free-money-card";
import { PageHeader } from "@/components/page-header";
import { horizonText } from "@/lib/horizon-text";
import { loadCouple } from "@/lib/server/couple";
import { activeAccounts, loadMoney } from "@/lib/server/money";
import { DEMO_FREE_MONEY } from "../hoje/demo-data";
import { AccountsSection } from "./accounts-section";
import { BillsSection, ExpectedIncomeSection } from "./bills-section";
import { pageSession } from "./money-session";
import { MoneyTabs } from "./money-tabs";
import { PurchaseSimulator } from "./purchase-simulator";
import { ReceivablesSection, RecentSection } from "./sections";

export const metadata: Metadata = { title: "Dinheiro" };

export default async function MoneyPage() {
  const session = await pageSession();

  if (!session) {
    return (
      <>
        <PageHeader title="Dinheiro" />
        <FreeMoneyCard result={calculateFreeMoney(DEMO_FREE_MONEY)} note="Exemplo fictício." />
      </>
    );
  }

  const [money, couple] = await Promise.all([
    loadMoney(session.supabase, session.userId),
    loadCouple(session.supabase, session.userId),
  ]);
  const sources = money.accounts.length;

  return (
    <>
      <PageHeader title="Dinheiro" />
      <MoneyTabs />
      <div className="flex flex-col gap-4">
        {activeAccounts(money.accounts).length > 0 && (
          <EntryButtons canTransfer={activeAccounts(money.accounts).length > 1} />
        )}
        {sources === 0 ? (
          // Sem contas não há saldo: melhor não mostrar um número enganoso.
          <p className="card">
            Cadastre sua primeira conta em “Contas e cartões” para a Aurevo calcular o seu dinheiro
            livre.
          </p>
        ) : (
          <>
            <FreeMoneyCard
              result={money.overview}
              // RN-068: de onde vem o número.
              note={`${horizonText(money.overview.horizon)} · Baseado em ${sources} ${sources === 1 ? "conta cadastrada" : "contas cadastradas"}.`}
              open
            />
            <AlertList alerts={money.alerts} />
            <ModalButton label="Posso comprar?" variant="ghost" className="w-full">
              <PurchaseSimulator
                freeCents={money.overview.freeCents}
                months={money.outlook}
                averageIncomeCents={money.averageIncomeCents}
              />
            </ModalButton>
          </>
        )}
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <div className="flex flex-col gap-4">
            <AccountsSection {...money} />
            <BillsSection {...money} />
            <ExpectedIncomeSection {...money} />
            <ReceivablesSection {...money} />
          </div>
          <RecentSection {...money} hasPartner={Boolean(couple?.partner)} />
        </div>
      </div>
    </>
  );
}
