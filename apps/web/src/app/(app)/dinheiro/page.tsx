import { calculateFreeMoney } from "@aurevo/core";
import type { Metadata } from "next";
import { AlertList } from "@/components/alert-list";
import { EntryButtons } from "@/components/entry-buttons";
import { ModalButton } from "@/components/modal";
import { FreeMoneyCard } from "@/components/free-money-card";
import { PageHeader } from "@/components/page-header";
import { horizonText } from "@/lib/horizon-text";
import { loadCouple } from "@/lib/server/couple";
import { activeAccounts, loadMoneyCached } from "@/lib/server/money";
import { DEMO_FREE_MONEY } from "../hoje/demo-data";
import { AccountsSection } from "./accounts-section";
import { BillsSection, ExpectedIncomeSection } from "./bills-section";
import { pageSession } from "./money-session";
import { MoneyPanels } from "./money-panels";
import { MoneyTabs } from "./money-tabs";
import { PurchaseSimulator } from "./purchase-simulator";
import { ReceivablesSection, RecentSection } from "./sections";

export const metadata: Metadata = { title: "Dinheiro" };

export default async function MoneyPage() {
  const session = await pageSession();

  if (!session) {
    return (
      <>
        <MoneyTabs current="/dinheiro" />
        <PageHeader title="Dinheiro" subtitle="Quanto do seu dinheiro é livre de verdade." />
        <FreeMoneyCard result={calculateFreeMoney(DEMO_FREE_MONEY)} note="Exemplo fictício." />
      </>
    );
  }

  const [money, couple] = await Promise.all([
    loadMoneyCached(session.supabase, session.userId),
    loadCouple(session.supabase, session.userId),
  ]);
  const sources = money.accounts.length;

  return (
    <>
      <MoneyTabs current="/dinheiro" />
      <PageHeader title="Dinheiro" subtitle="Quanto do seu dinheiro é livre de verdade." />
      <MoneyPanels
        overdue={money.unpaidBills.filter((bill) => bill.dueDay < money.today).length}
        summary={
          <>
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
            />
            <AlertList alerts={money.alerts} limit={2} />
            <ModalButton label="Posso comprar?" variant="ghost" className="w-full">
              <PurchaseSimulator
                freeCents={money.overview.freeCents}
                months={money.outlook}
                averageIncomeCents={money.averageIncomeCents}
              />
            </ModalButton>
          </>
        )}
          </>
        }
        accounts={<AccountsSection {...money} />}
        bills={
          <>
            <BillsSection {...money} />
            <ExpectedIncomeSection {...money} />
            <ReceivablesSection {...money} />
          </>
        }
        recent={<RecentSection {...money} hasPartner={Boolean(couple?.partner)} />}
      />
    </>
  );
}
