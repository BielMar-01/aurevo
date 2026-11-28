import { ACCOUNT_KINDS, dueStatus, dueAtFromDay, formatBRL } from "@aurevo/core";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { ConfirmDeleteButton } from "@/components/delete-button";
import { CheckField, Field, MoneyField, SelectField } from "@/components/fields";
import { shortDay } from "@/lib/format-day";
import { asInput } from "@/lib/money-input-value";
import type { CardAccount, loadMoney } from "@/lib/server/money";
import {
  createBill,
  createReceivable,
  deleteAccount,
  deleteBill,
  deleteReceivable,
  payBill,
  settleReceivable,
  updateAccount,
  updateBillAmount,
} from "./actions";
import { AddAccountForm } from "./add-account-form";
import { CardFields } from "./card-fields";
import { TransactionList } from "./transaction-list";
import { amountClass, Disclosure, Section, toOptions } from "./ui";

type Money = Awaited<ReturnType<typeof loadMoney>>;

/** RN-063: fatura fechada, aberta e o que ainda vem de parcelas. */
function CardDetails({ card }: { card: CardAccount }) {
  const { invoices, limitCents } = card;
  const later = invoices?.laterCents ?? -card.balanceCents - card.dueThisMonthCents;
  return (
    <div className="w-full text-[13px] text-ink-muted">
      {invoices && invoices.closedCents > 0 && (
        <p className={invoices.overdue ? "font-semibold text-negative" : undefined}>
          Fatura fechada: {formatBRL(invoices.closedCents)}
          {invoices.closedDueDay &&
            ` · ${invoices.overdue ? "atrasada, venceu" : "vence"} ${shortDay(invoices.closedDueDay)}`}
        </p>
      )}
      {invoices && (
        <p>
          Fatura aberta: {formatBRL(invoices.openCents)} · fecha {shortDay(invoices.closesOn)}
        </p>
      )}
      {later > 0 && <p>Parcelas das próximas faturas: {formatBRL(later)}</p>}
      {limitCents && (
        <p>
          Limite {formatBRL(limitCents)} · disponível{" "}
          {formatBRL(Math.max(0, limitCents + Math.min(0, card.balanceCents)))}
        </p>
      )}
    </div>
  );
}

export function AccountsSection({ accounts, cards }: Pick<Money, "accounts" | "cards">) {
  return (
    <Section title="Contas e cartões">
      <ul className="divide-y divide-line">
        {accounts.map((account) => {
          const card = cards.find((c) => c.id === account.id);
          return (
            <li key={account.id} className="flex flex-wrap items-center gap-2 py-2">
              <div className="min-w-0 flex-1">
                <p className="font-semibold break-words">{account.name}</p>
                <p className="text-[13px] text-ink-muted">
                  {ACCOUNT_KINDS[account.kind]}
                  {account.kind === "savings" && " · não entra no dinheiro livre"}
                </p>
              </div>
              <p className={amountClass}>
                {card
                  ? card.balanceCents > 0
                    ? formatBRL(card.balanceCents)
                    : // O que pesa neste mês; as parcelas seguintes aparecem abaixo.
                      `Fatura ${formatBRL(card.dueThisMonthCents)}`
                  : formatBRL(account.balanceCents)}
              </p>
              <ConfirmDeleteButton
                action={deleteAccount.bind(null, account.id)}
                label={`Excluir conta: ${account.name}`}
                question={`Excluir a conta "${account.name}"?`}
              />
              {card && <CardDetails card={card} />}
              <Disclosure label={`Editar ${account.name}`}>
                <ActionForm action={updateAccount} submitLabel="Salvar conta" successMessage="Conta atualizada.">
                  <input type="hidden" name="account" value={account.id} />
                  <input type="hidden" name="kind" value={account.kind} />
                  <Field label="Nome" name="name" maxLength={60} defaultValue={account.name} required />
                  {card && <CardFields {...card} />}
                </ActionForm>
              </Disclosure>
            </li>
          );
        })}
      </ul>
      <Disclosure label="Adicionar conta ou cartão" open={accounts.length === 0}>
        <AddAccountForm operationId={randomUUID()} />
      </Disclosure>
    </Section>
  );
}

export function BillsSection({
  unpaidBills,
  accounts,
  today,
  categories,
}: Pick<Money, "unpaidBills" | "accounts" | "today" | "categories">) {
  return (
    <Section title="Contas a pagar">
      {unpaidBills.length === 0 && <p className="mt-3 text-ink-muted">Nenhuma conta em aberto.</p>}
      <ul className="divide-y divide-line">
        {unpaidBills.map((bill) => {
          const status = dueStatus(dueAtFromDay(bill.dueDay)!, new Date(`${today}T15:00:00Z`));
          return (
            <li key={bill.id} className="py-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold break-words">{bill.title}</p>
                  <p className={`text-[13px] ${status === "overdue" ? "font-semibold text-negative" : "text-ink-muted"}`}>
                    {status === "overdue" ? "atrasada, venceu " : "vence "}
                    {status === "today" ? "hoje" : shortDay(bill.dueDay)}
                    {bill.repeats && " · todo mês"}
                  </p>
                  {bill.timesThisMonth > 1 && (
                    <p className="text-[13px] text-ink-muted">
                      {bill.timesThisMonth} vencimentos até o fim do mês entram no cálculo.
                    </p>
                  )}
                </div>
                <p className={amountClass}>{formatBRL(bill.amountCents)}</p>
                <ConfirmDeleteButton
                  action={deleteBill.bind(null, bill.id)}
                  label={`Excluir conta a pagar: ${bill.title}`}
                  question={
                    bill.repeats
                      ? `Excluir "${bill.title}"? A repetição mensal também acaba.`
                      : `Excluir "${bill.title}"?`
                  }
                />
              </div>
              {accounts.length > 0 && (
                <ActionForm action={payBill} submitLabel="Pagar" className="mt-2 flex flex-wrap items-end gap-2">
                  <input type="hidden" name="bill" value={bill.id} />
                  <SelectField
                    label="Pagar com"
                    name="account"
                    aria-label={`Pagar ${bill.title} com`}
                    options={accounts.map((a) => ({ value: a.id, label: a.name }))}
                  />
                </ActionForm>
              )}
              <Disclosure label="Alterar valor">
                <ActionForm
                  action={updateBillAmount}
                  submitLabel="Salvar valor"
                  className="flex flex-wrap items-end gap-2"
                >
                  <input type="hidden" name="bill" value={bill.id} />
                  <MoneyField
                    key={`bill-${bill.id}-${bill.amountCents}`}
                    label="Novo valor (R$)"
                    name="amount"
                    aria-label={`Novo valor de ${bill.title}`}
                    defaultValue={asInput(bill.amountCents)}
                    required
                  />
                </ActionForm>
              </Disclosure>
            </li>
          );
        })}
      </ul>
      <Disclosure label="Adicionar conta a pagar">
        <ActionForm action={createBill} submitLabel="Adicionar conta a pagar" initialOperationId={randomUUID()}>
          <Field label="O que é" name="title" maxLength={200} required />
          <MoneyField label="Valor (R$)" name="amount" required />
          <Field label="Vencimento" name="day" type="date" required />
          <SelectField
            label="Categoria"
            name="category"
            options={toOptions(categories.expense)}
            defaultValue={categories.expense.includes("Moradia") ? "Moradia" : "Outros"}
          />
          <CheckField label="Repete todo mês" name="repeat" />
        </ActionForm>
      </Disclosure>
    </Section>
  );
}

export function ReceivablesSection({ receivables, accounts }: Pick<Money, "receivables" | "accounts">) {
  const destinations = accounts.filter((a) => a.kind !== "credit_card");
  const total = receivables.reduce((sum, r) => sum + Number(r.amount_cents), 0);

  return (
    <Section title="Quem me deve">
      <p className="mt-1 text-ink-muted">
        {receivables.length === 0
          ? "Ninguém está devendo."
          : `A receber: ${formatBRL(total)}. Só entra no dinheiro livre depois de recebido.`}
      </p>
      <ul className="divide-y divide-line">
        {receivables.map((r) => (
          <li key={r.id} className="py-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="min-w-0 flex-1">
                <p className="font-semibold break-words">{r.debtor_name}</p>
                {r.reason && <p className="text-[13px] break-words text-ink-muted">{r.reason}</p>}
              </div>
              <p className={`${amountClass} text-positive`}>{formatBRL(Number(r.amount_cents))}</p>
              {/* O que veio de um gasto dividido some ao desfazer o gasto. */}
              {!r.source_transaction_id && (
                <ConfirmDeleteButton
                  action={deleteReceivable.bind(null, r.id)}
                  label={`Excluir valor a receber de ${r.debtor_name}`}
                  question={`Excluir o valor a receber de ${r.debtor_name}?`}
                />
              )}
            </div>
            {destinations.length > 0 && (
              <ActionForm action={settleReceivable} submitLabel="Recebi" className="mt-2 flex flex-wrap items-end gap-2">
                <input type="hidden" name="receivable" value={r.id} />
                <SelectField
                  label="Entrou em"
                  name="account"
                  aria-label={`Valor de ${r.debtor_name} entrou em`}
                  options={destinations.map((a) => ({ value: a.id, label: a.name }))}
                />
              </ActionForm>
            )}
          </li>
        ))}
      </ul>
      <Disclosure label="Anotar quem me deve">
        <ActionForm action={createReceivable} submitLabel="Anotar" initialOperationId={randomUUID()}>
          <Field label="Quem" name="debtor" maxLength={80} required />
          <MoneyField label="Quanto (R$)" name="amount" required />
          <Field label="Motivo (opcional)" name="reason" maxLength={200} />
        </ActionForm>
      </Disclosure>
    </Section>
  );
}

export function RecentSection(
  props: Pick<Money, "transactions" | "accounts" | "categories" | "today"> & { hasPartner: boolean },
) {
  return (
    <Section title="Últimos lançamentos">
      {props.transactions.length === 0 && <p className="mt-3 text-ink-muted">Nada lançado ainda.</p>}
      <TransactionList {...props} />
      <Link href="/dinheiro/lancamentos" className="mt-2 inline-flex min-h-11 items-center font-semibold text-brand">
        Ver por mês e parcelas futuras
      </Link>
    </Section>
  );
}
