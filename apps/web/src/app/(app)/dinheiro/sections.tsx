import {
  ACCOUNT_KINDS,
  dueStatus,
  dueAtFromDay,
  EXPENSE_CATEGORIES,
  formatBRL,
} from "@aurevo/core";
import { randomUUID } from "node:crypto";
import { ActionForm } from "@/components/action-form";
import { ConfirmDeleteButton } from "@/components/delete-button";
import { CheckField, Field, MoneyField, SelectField } from "@/components/fields";
import { CoupleExpenseButton } from "./couple-expense-button";
import { shortDay } from "@/lib/format-day";
import type { loadMoney } from "@/lib/server/money";
import {
  createAccount,
  createBill,
  createReceivable,
  deleteAccount,
  deleteBill,
  deleteReceivable,
  deleteTransaction,
  payBill,
  saveAdjustments,
  settleReceivable,
  updateBillAmount,
} from "./actions";

type Money = Awaited<ReturnType<typeof loadMoney>>;

export const toOptions = (values: readonly string[]) =>
  values.map((value) => ({ value, label: value }));

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card">
      <h2 className="font-display text-2xl font-bold">{title}</h2>
      {children}
    </section>
  );
}

function Disclosure({ label, open, children }: { label: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details className="mt-3" open={open}>
      <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-brand">
        {label}
      </summary>
      <div className="mt-2">{children}</div>
    </details>
  );
}

const amountClass = "shrink-0 font-display text-[17px] font-bold tabular-nums";
const asInput = (cents: number) => formatBRL(cents).replace("R$ ", "");

export function AccountsSection({ accounts }: Pick<Money, "accounts">) {
  return (
    <Section title="Contas e cartões">
      <ul className="divide-y divide-line">
        {accounts.map((account) => {
          const card = account.kind === "credit_card";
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
                {card && account.balanceCents <= 0
                  ? `Fatura ${formatBRL(-account.balanceCents)}`
                  : formatBRL(account.balanceCents)}
              </p>
              <ConfirmDeleteButton
                action={deleteAccount.bind(null, account.id)}
                label={`Excluir conta: ${account.name}`}
                question={`Excluir a conta "${account.name}"?`}
              />
            </li>
          );
        })}
      </ul>
      <Disclosure label="Adicionar conta ou cartão" open={accounts.length === 0}>
        <ActionForm action={createAccount} submitLabel="Adicionar conta" initialOperationId={randomUUID()}>
          <Field label="Nome" name="name" maxLength={60} required />
          <SelectField
            label="Tipo"
            name="kind"
            options={Object.entries(ACCOUNT_KINDS).map(([value, label]) => ({ value, label }))}
          />
          <MoneyField label="Saldo de hoje (no cartão, quanto você deve)" name="balance" />
        </ActionForm>
      </Disclosure>
    </Section>
  );
}

export function BillsSection({ unpaidBills, accounts, today }: Pick<Money, "unpaidBills" | "accounts" | "today">) {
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
          <SelectField label="Categoria" name="category" options={toOptions(EXPENSE_CATEGORIES)} defaultValue="Moradia" />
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

const KIND_LABEL: Record<string, string> = {
  transfer: "Transferência",
  reimbursement: "Recebimento",
};

export function TransactionsSection({
  transactions,
  accounts,
  hasPartner,
}: Pick<Money, "transactions" | "accounts"> & { hasPartner: boolean }) {
  const names = new Map(accounts.map((a) => [a.id, a.name]));
  return (
    <Section title="Últimos lançamentos">
      {transactions.length === 0 && <p className="mt-3 text-ink-muted">Nada lançado ainda.</p>}
      <ul className="divide-y divide-line">
        {transactions.map((t) => {
          const cents = Number(t.amount_cents);
          const title = t.description || t.category || KIND_LABEL[t.kind] || "Lançamento";
          const split = t.split as { with: string; other_cents: number } | null;
          return (
            <li key={t.id} className="flex flex-wrap items-center gap-2 py-2">
              <div className="min-w-0 flex-1">
                <p className="font-semibold break-words">{title}</p>
                <p className="text-[13px] break-words text-ink-muted">
                  {shortDay(t.occurred_on)} · {names.get(t.account_id)} · {KIND_LABEL[t.kind] ?? t.category}
                  {split && ` · ${formatBRL(split.other_cents)} de ${split.with}`}
                </p>
                {hasPartner && t.kind === "expense" && !split && (
                  <CoupleExpenseButton id={t.id} title={title} couple={Boolean(t.couple_space_id)} />
                )}
              </div>
              {/* Gasto comum nunca é vermelho. */}
              <p className={amountClass}>{cents > 0 ? `+${formatBRL(cents)}` : formatBRL(cents)}</p>
              <ConfirmDeleteButton
                action={deleteTransaction.bind(null, t.id)}
                label={`Desfazer lançamento: ${title}, ${formatBRL(cents)}`}
                question={
                  t.transfer_id
                    ? "Desfazer esta transferência? As duas pontas serão desfeitas."
                    : `Desfazer "${title}"?`
                }
              />
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

export function AdjustmentsSection({ adjustments }: Pick<Money, "adjustments">) {
  return (
    <Section title="Ajustes do cálculo">
      <p className="mt-1 text-ink-muted">
        Metas e despesas previstas ainda são informadas por você: atualize quando gastar ou guardar.
      </p>
      <Disclosure label="Editar ajustes">
        <ActionForm action={saveAdjustments} submitLabel="Salvar ajustes" successMessage="Ajustes salvos.">
          <MoneyField
            key={`reserved-${adjustments.reservedForGoalsCents}`}
            label="Ainda falta guardar para metas neste mês (R$)"
            name="reserved"
            defaultValue={asInput(adjustments.reservedForGoalsCents)}
          />
          <MoneyField
            key={`planned-${adjustments.plannedExpensesCents}`}
            label="Ainda esperado de gastos neste mês (R$)"
            name="planned"
            defaultValue={asInput(adjustments.plannedExpensesCents)}
          />
          <MoneyField
            key={`margin-${adjustments.fixedSafetyMarginCents}`}
            label="Margem de segurança mínima (R$)"
            name="margin"
            defaultValue={asInput(adjustments.fixedSafetyMarginCents)}
          />
          <p className="text-[13px] text-ink-muted">
            A margem usada é o maior valor entre este e 5% da sua renda média mensal.
          </p>
        </ActionForm>
      </Disclosure>
    </Section>
  );
}
