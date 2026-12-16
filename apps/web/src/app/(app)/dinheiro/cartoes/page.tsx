import {
  creditSummary,
  dueAfter,
  formatBRL,
  installmentPlans,
  installmentSchedule,
  nextClosing,
  type InstallmentPlan,
} from "@aurevo/core";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { randomUUID } from "node:crypto";
import { ConfirmDeleteButton } from "@/components/delete-button";
import { DetailRow, Facts } from "@/components/detail-row";
import { ModalButton } from "@/components/modal";
import { EmptyState, PageHeader } from "@/components/page-header";
import { shortDay } from "@/lib/format-day";
import { loadInstallments, loadOpenInvoices, type InvoiceEntry } from "@/lib/server/credit";
import { activeAccounts, loadMoneyCached, type CardAccount } from "@/lib/server/money";
import { CardDetails, Forecast, PayInvoice } from "../accounts-section";
import { deleteTransaction } from "../actions";
import { AddAccountForm } from "../add-account-form";
import { pageSession } from "../money-session";
import { MoneyTabs } from "../money-tabs";
import { Anticipate } from "../transaction-list";
import { amountClass, Disclosure, Section } from "../ui";
import { NewPurchaseButton } from "./card-actions";

export const metadata: Metadata = { title: "Cartões" };

/** "mar. de 2027" a partir de AAAA-MM. */
const monthLabel = (month: string) =>
  new Intl.DateTimeFormat("pt-BR", { month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${month}-15T12:00:00Z`),
  );
const fullDay = (day: string) => `${shortDay(day)} de ${day.slice(0, 4)}`;
const MONTHS_SHOWN = 12;

function Bar({ percent, label }: { percent: number; label: string }) {
  return (
    <span
      role="progressbar"
      aria-label={label}
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      className="mt-1 block h-2 overflow-hidden rounded-full bg-surface-300"
    >
      <span className="bar-x block h-full bg-brand" style={{ width: `${Math.min(percent, 100)}%` }} />
    </span>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[0.8125rem] text-on-brand-deep-muted">{label}</dt>
      <dd className="font-display text-2xl font-semibold tabular-nums">{value}</dd>
      {hint && <dd className="text-[0.8125rem] text-on-brand-deep-muted">{hint}</dd>}
    </div>
  );
}

function PlanRow({ plan, cardName }: { plan: InstallmentPlan; cardName: string }) {
  const done = plan.remainingCount === 0;
  const left = done
    ? "Todas as parcelas já entraram"
    : `Faltam ${plan.remainingCount} de ${plan.count} · ${formatBRL(plan.remainingCents)}`;
  return (
    <li className="py-3">
      <DetailRow
        title={plan.title}
        summary={
          <span className="block w-full">
            <span className="flex flex-wrap items-baseline justify-between gap-x-3">
              <span className="min-w-0 font-semibold break-words">{plan.title}</span>
              <span className={amountClass}>
                {formatBRL(plan.monthlyCents)}
                <span className="font-sans text-[0.8125rem] font-normal text-ink-muted"> por mês</span>
              </span>
            </span>
            <Bar
              percent={Math.round((plan.enteredCount / plan.count) * 100)}
              label={`${plan.title}: ${plan.enteredCount} de ${plan.count} parcelas já entraram`}
            />
            <span className="mt-1 block text-[0.8125rem] font-semibold">{left}</span>
            <span className="block text-[0.8125rem] text-ink-muted">
              {cardName} · total {formatBRL(plan.totalCents)}
              {!done && ` · última em ${monthLabel(plan.lastDay.slice(0, 7))}`}
            </span>
          </span>
        }
      >
        <Facts
          items={[
            ["Valor da compra", formatBRL(plan.totalCents)],
            ["Parcela", formatBRL(plan.monthlyCents)],
            ["Já entraram", `${plan.enteredCount} de ${plan.count}`],
            ["Faltam", done ? "nenhuma" : `${plan.remainingCount}, somando ${formatBRL(plan.remainingCents)}`],
            ["Próxima", plan.nextDay && fullDay(plan.nextDay)],
            ["Comprado em", fullDay(plan.boughtOn)],
            ["Cartão", cardName],
            ["Categoria", plan.category],
          ]}
        />
        <div>
          <h3 className="font-semibold">Parcelas</h3>
          <ul aria-label="Parcelas" className="ruled">
            {plan.parts.map((part) => (
              <li key={part.id} className="flex items-center justify-between gap-3 py-2">
                <span>
                  {part.no} de {plan.count} · {fullDay(part.day)}
                  <span className="block text-[0.8125rem] text-ink-muted">
                    {plan.nextDay && part.day >= plan.nextDay ? "a entrar" : "já na fatura"}
                  </span>
                </span>
                <span className={amountClass}>{formatBRL(part.cents)}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-[0.8125rem] text-ink-muted">
          “Já na fatura” quer dizer que a data da parcela chegou. O pagamento é da fatura inteira.
        </p>
        {!done && <Anticipate t={{ installment_group: plan.group }} title={plan.title} />}
        <ConfirmDeleteButton
          action={deleteTransaction.bind(null, plan.parts[0]!.id)}
          label={`Desfazer compra parcelada: ${plan.title}`}
          question={`Desfazer a compra "${plan.title}"? As ${plan.count} parcelas serão desfeitas.`}
          text="Desfazer a compra"
        />
      </DetailRow>
    </li>
  );
}

function InvoiceList({ entries }: { entries: InvoiceEntry[] }) {
  return (
    <Disclosure label={`Compras desta fatura (${entries.length})`}>
      <ul aria-label="Compras desta fatura" className="ruled">
        {entries.map((entry) => (
          <li key={entry.id} className="flex items-center justify-between gap-3 py-2">
            <span className="min-w-0 break-words">
              {entry.title}
              <span className="block text-[0.8125rem] text-ink-muted">
                {shortDay(entry.day)}
                {entry.installment && ` · parcela ${entry.installment}`}
                {entry.cents < 0 && " · valor que voltou"}
              </span>
            </span>
            <span className={amountClass}>{formatBRL(entry.cents)}</span>
          </li>
        ))}
      </ul>
    </Disclosure>
  );
}

function CardBlock({
  card,
  entries,
  money,
}: {
  card: CardAccount;
  entries: InvoiceEntry[];
  money: Awaited<ReturnType<typeof loadMoneyCached>>;
}) {
  const sources = activeAccounts(money.accounts).filter((a) => a.kind !== "credit_card");
  const used = Math.max(0, -card.totalCents);
  const percent = card.limitCents ? Math.round((used / card.limitCents) * 100) : null;
  return (
    <Section title={card.name}>
      {card.additional.length > 0 && (
        <p className="text-[0.8125rem] text-ink-muted">
          Com os adicionais: {card.additional.map((a) => a.name).join(", ")}
        </p>
      )}
      {card.limitCents && percent !== null && (
        <div className="mt-2">
          <p className="font-semibold">
            Limite usado: {formatBRL(used)} de {formatBRL(card.limitCents)} ({percent}%)
          </p>
          <Bar percent={percent} label={`Limite usado do ${card.name}`} />
        </div>
      )}
      <div className="mt-2">
        <CardDetails card={card} />
      </div>
      {!card.closingDay && (
        <p className="mt-2 text-[0.8125rem] text-ink-muted">
          Informe o dia de fechamento (no Resumo, em Contas e cartões) para separar as faturas.
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {!card.archived && <NewPurchaseButton card={card.id} name={card.name} />}
        <PayInvoice card={card} sources={sources} />
      </div>
      {card.closingDay && <InvoiceList entries={entries} />}
      <Forecast card={card} />
    </Section>
  );
}

/** Cartão de crédito: o que se deve, o que vem em cada mês e quantas parcelas faltam. */
export default async function CardsPage() {
  const session = await pageSession();
  if (!session) redirect("/dinheiro");
  const { supabase, userId } = session;

  const money = await loadMoneyCached(supabase, userId);
  const [installments, invoices] = await Promise.all([
    loadInstallments(supabase, userId),
    loadOpenInvoices(supabase, userId, money.cards, money.today),
  ]);

  const plans = installmentPlans(installments, money.today);
  const active = plans.filter((plan) => plan.remainingCount > 0);
  const finished = plans.filter((plan) => plan.remainingCount === 0);
  const summary = creditSummary(plans);
  // O adicional entra na fatura do cartão principal.
  const invoiceOf = new Map(
    money.cards.flatMap((card) => [card, ...card.additional].map((a) => [a.id, card] as const)),
  );
  const schedule = installmentSchedule(installments, money.today, (row) => {
    const card = invoiceOf.get(row.accountId);
    if (!card?.closingDay) return null;
    const closing = nextClosing(row.day, card.closingDay);
    return card.dueDay ? dueAfter(closing, card.dueDay) : closing;
  }).slice(0, MONTHS_SHOWN);
  const highest = Math.max(1, ...schedule.map((m) => m.cents));
  const names = new Map(
    [...money.accounts, ...money.archived].map((account) => [account.id, account.name]),
  );
  const owed = money.cards.reduce((sum, card) => sum + Math.max(0, -card.totalCents), 0);
  const current = money.cards.reduce(
    (sum, card) =>
      sum +
      (card.invoices ? card.invoices.closedCents + card.invoices.openCents : card.dueThisMonthCents),
    0,
  );
  const limit = money.cards.reduce((sum, card) => sum + (card.limitCents ?? 0), 0);
  const mainCards = activeAccounts(money.accounts).filter((a) => a.kind === "credit_card" && !a.parentId);

  return (
    <>
      <MoneyTabs current="/dinheiro/cartoes" />
      <PageHeader title="Dinheiro" subtitle="Cartões, faturas e limites." />
      <div className="mx-auto flex max-w-2xl flex-col gap-4">
        {money.cards.length === 0 ? (
          <EmptyState>
            Nenhum cartão ainda. Cadastre um para acompanhar a fatura, o limite e as parcelas.
          </EmptyState>
        ) : (
          <>
            <section
              aria-label="No crédito"
              className="rounded-xl bg-brand-deep p-6 text-on-brand-deep shadow-md"
            >
              <h2 className="text-[0.6875rem] font-semibold tracking-[0.08em] text-on-brand-deep-muted uppercase">
                No crédito
              </h2>
              <dl className="mt-2 grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <dt className="text-[0.8125rem] text-on-brand-deep-muted">Total que você deve nos cartões</dt>
                  <dd className="font-display text-[40px] leading-[44px] font-semibold tabular-nums">
                    {formatBRL(owed)}
                  </dd>
                  <dd className="text-[0.8125rem] text-on-brand-deep-muted">
                    Inclui as parcelas que ainda vão entrar.
                    {limit > 0 && ` Limite somado: ${formatBRL(limit)}.`}
                  </dd>
                </div>
                <Stat label="Faturas atuais" value={formatBRL(current)} hint="fechadas e abertas" />
                <Stat
                  label="Parcelas a entrar"
                  value={formatBRL(summary.remainingCents)}
                  hint={
                    summary.endsIn
                      ? `${summary.activeCount} ${summary.activeCount === 1 ? "compra" : "compras"}, até ${monthLabel(summary.endsIn)}`
                      : "nenhuma parcela por vir"
                  }
                />
              </dl>
            </section>

            {schedule.length > 0 && (
              <Section title="Parcelas por mês">
                <ul aria-label="Parcelas por mês" className="ruled mt-2">
                  {schedule.map((month) => (
                    <li key={month.month} className="py-2">
                      <p className="flex items-baseline justify-between gap-3">
                        <span className="first-letter:uppercase">
                          {monthLabel(month.month)}
                          <span className="text-[0.8125rem] text-ink-muted">
                            {" "}
                            · {month.count} {month.count === 1 ? "parcela" : "parcelas"}
                          </span>
                        </span>
                        <span className={amountClass}>{formatBRL(month.cents)}</span>
                      </p>
                      <span aria-hidden className="mt-1 block h-1.5 rounded-full bg-surface-300">
                        <span
                          className="block h-full rounded-full bg-brand"
                          style={{ width: `${Math.round((month.cents / highest) * 100)}%` }}
                        />
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-[0.8125rem] text-ink-muted">
                  Cada parcela conta no mês em que vence a fatura dela, inclusive a que já entrou numa
                  fatura que ainda não venceu: por isso pode haver um mês a mais que as parcelas a
                  entrar. Compras à vista não aparecem aqui.
                </p>
              </Section>
            )}

            <Section title="Compras parceladas">
              {active.length === 0 && (
                <p className="mt-2 text-ink-muted">Nenhuma compra com parcelas por vir.</p>
              )}
              <ul aria-label="Compras com parcelas por vir" className="ruled mt-2">
                {active.map((plan) => (
                  <PlanRow key={plan.group} plan={plan} cardName={names.get(plan.accountId) ?? "Cartão"} />
                ))}
              </ul>
              {finished.length > 0 && (
                <Disclosure label={`Quitadas (${finished.length})`}>
                  <ul className="ruled">
                    {finished.map((plan) => (
                      <PlanRow key={plan.group} plan={plan} cardName={names.get(plan.accountId) ?? "Cartão"} />
                    ))}
                  </ul>
                </Disclosure>
              )}
            </Section>

            {money.cards.map((card) => (
              <CardBlock key={card.id} card={card} entries={invoices.get(card.id) ?? []} money={money} />
            ))}
          </>
        )}
        <ModalButton label="Adicionar cartão" title="Novo cartão" variant="primary">
          <AddAccountForm
            operationId={randomUUID()}
            initialKind="credit_card"
            mainCards={mainCards.map(({ id, name }) => ({ id, name }))}
          />
        </ModalButton>
      </div>
    </>
  );
}
