import { formatBRL } from "@aurevo/core";
import { ActionForm } from "@/components/action-form";
import { ConfirmDeleteButton } from "@/components/delete-button";
import { Field, MoneyField, SelectField } from "@/components/fields";
import { shortDay } from "@/lib/format-day";
import { asInput } from "@/lib/money-input-value";
import type { Account, TransactionRow } from "@/lib/server/money";
import { deleteTransaction, editTransaction } from "./actions";
import { CoupleExpenseButton } from "./couple-expense-button";
import { amountClass, Disclosure, toOptions } from "./ui";

const KIND_LABEL: Record<string, string> = {
  transfer: "Transferência",
  reimbursement: "Recebimento",
};

interface Props {
  transactions: TransactionRow[];
  accounts: Account[];
  categories: { expense: string[]; income: string[] };
  hasPartner: boolean;
  today: string;
}

function EditForm({
  t,
  title,
  accounts,
  categories,
  today,
}: { t: TransactionRow; title: string } & Pick<Props, "accounts" | "categories" | "today">) {
  const kind = t.kind === "income" ? "income" : "expense";
  // Uma categoria escondida depois continua disponível para quem já a usa.
  const options =
    t.category && !categories[kind].includes(t.category)
      ? [t.category, ...categories[kind]]
      : categories[kind];
  const installment = Boolean(t.installment_group);

  return (
    <Disclosure label={`Editar ${title}`}>
      <ActionForm action={editTransaction} submitLabel="Salvar" successMessage="Lançamento atualizado.">
        <input type="hidden" name="transaction" value={t.id} />
        {installment ? (
          <p className="text-[13px] text-ink-muted">
            Numa compra parcelada, categoria e descrição valem para todas as parcelas. Para mudar
            valor, cartão ou data, desfaça e lance de novo.
          </p>
        ) : (
          <>
            <MoneyField
              key={`amount-${t.amount_cents}`}
              label="Valor (R$)"
              name="amount"
              defaultValue={asInput(Math.abs(Number(t.amount_cents)))}
              required
            />
            <SelectField
              label="Conta ou cartão"
              name="account"
              defaultValue={t.account_id}
              options={accounts.map((a) => ({ value: a.id, label: a.name }))}
            />
            <Field
              label="Data"
              name="day"
              type="date"
              defaultValue={t.occurred_on}
              max={today}
              required
            />
          </>
        )}
        <SelectField
          label="Categoria"
          name="category"
          defaultValue={t.category ?? "Outros"}
          options={toOptions(options)}
        />
        <Field
          label="Descrição (opcional)"
          name="description"
          maxLength={200}
          defaultValue={t.description ?? ""}
        />
      </ActionForm>
    </Disclosure>
  );
}

export function TransactionList({
  transactions,
  accounts,
  categories,
  hasPartner,
  today,
}: Props) {
  const names = new Map(accounts.map((a) => [a.id, a.name]));
  return (
    <ul className="divide-y divide-line">
      {transactions.map((t) => {
        const cents = Number(t.amount_cents);
        const title = t.description || t.category || KIND_LABEL[t.kind] || "Lançamento";
        const label = t.installment_group
          ? `${title} (${t.installment_no}/${t.installment_count})`
          : title;
        const editable = t.kind === "expense" || t.kind === "income";
        return (
          <li key={t.id} className="flex flex-wrap items-center gap-2 py-2">
            <div className="min-w-0 flex-1">
              <p className="font-semibold break-words">{label}</p>
              <p className="text-[13px] break-words text-ink-muted">
                {shortDay(t.occurred_on)} · {names.get(t.account_id)} ·{" "}
                {KIND_LABEL[t.kind] ?? t.category}
                {t.split && ` · ${formatBRL(t.split.other_cents)} de ${t.split.with}`}
                {t.occurred_on > today && " · parcela futura"}
              </p>
              {hasPartner && t.kind === "expense" && !t.split && (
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
                  : t.installment_group
                    ? `Desfazer a compra "${title}"? As ${t.installment_count} parcelas serão desfeitas.`
                    : `Desfazer "${title}"?`
              }
            />
            {editable && (
              <EditForm t={t} title={label} accounts={accounts} categories={categories} today={today} />
            )}
          </li>
        );
      })}
    </ul>
  );
}
