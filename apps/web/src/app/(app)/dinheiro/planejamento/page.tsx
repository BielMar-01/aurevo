import { formatBRL } from "@aurevo/core";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { MoneyField, SelectField } from "@/components/fields";
import { PageHeader } from "@/components/page-header";
import { loadMoneyCached } from "@/lib/server/money";
import { pageSession } from "../money-session";
import { MoneyTabs } from "../money-tabs";
import { saveBudget } from "../planning-actions";
import { ModalButton, Section, toOptions } from "../ui";
import { GoalsSection } from "./goals-section";
import { RecurringSection } from "./recurring-section";

export const metadata: Metadata = { title: "Planejamento" };

type Money = Awaited<ReturnType<typeof loadMoneyCached>>;

function BudgetsSection({ budgets, spent, categories }: Money) {
  return (
    <Section title="Orçamento do mês">
      <p className="mt-1 text-ink-muted">
        O que você espera gastar por categoria. O que ainda não foi gasto sai do dinheiro livre.
        Contas a pagar não entram aqui.
      </p>
      <ul className="divide-y divide-line">
        {budgets.map((budget) => {
          const used = spent.get(budget.category) ?? 0;
          const left = budget.monthlyCents - used;
          return (
            <li key={budget.category} className="py-2">
              <p className="font-semibold break-words">{budget.category}</p>
              <p className="text-[0.8125rem] text-ink-muted">
                Gasto {formatBRL(used)} de {formatBRL(budget.monthlyCents)} ·{" "}
                {left >= 0 ? `ainda previsto ${formatBRL(left)}` : `passou ${formatBRL(-left)}`}
              </p>
            </li>
          );
        })}
      </ul>
      <ModalButton label="Definir orçamento" variant="primary">
        <ActionForm action={saveBudget} submitLabel="Salvar orçamento" successMessage="Orçamento salvo.">
          <SelectField label="Categoria do orçamento" name="category" options={toOptions(categories.expense)} />
          <MoneyField label="Valor por mês (vazio para tirar)" name="amount" />
        </ActionForm>
      </ModalButton>
    </Section>
  );
}

export default async function PlanningPage() {
  const session = await pageSession();
  if (!session) redirect("/dinheiro");
  const money = await loadMoneyCached(session.supabase, session.userId);

  return (
    <>
      <MoneyTabs current="/dinheiro/planejamento" />
      <PageHeader title="Dinheiro" subtitle="O que vem pela frente." />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <GoalsSection
          goals={money.goals}
          accounts={money.accounts}
          today={money.today}
          homes={money.homes}
        />
        <BudgetsSection {...money} />
      </div>
      <div className="mt-4">
        <RecurringSection supabase={session.supabase} userId={session.userId} today={money.today} />
      </div>
      <Link
        href="/configuracoes/dinheiro"
        className="mt-3 inline-flex min-h-11 items-center font-semibold text-brand"
      >
        Cálculo do dinheiro livre, alertas e categorias
      </Link>
    </>
  );
}
