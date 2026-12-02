import { formatBRL } from "@aurevo/core";
import { randomUUID } from "node:crypto";
import { ActionForm } from "@/components/action-form";
import { ConfirmDeleteButton } from "@/components/delete-button";
import { DetailRow, Facts } from "@/components/detail-row";
import { Field, MoneyField, SelectField } from "@/components/fields";
import { shortDay } from "@/lib/format-day";
import { asInput } from "@/lib/money-input-value";
import type { Account, TransactionRow } from "@/lib/server/money";
import { addRefund, anticipateInstallments, deleteTransaction, editTransaction } from "./actions";
import { CoupleExpenseButton } from "./couple-expense-button";
import { amountClass, Disclosure, ModalButton, toOptions } from "./ui";

const KIND_LABEL: Record<string, string> = {
  transfer: "Transferência",
  reimbursement: "Recebimento",
};
const kindLabel = (t: TransactionRow) =>
  t.refund_of ? "Estorno" : t.settlement_id ? "Acerto" : KIND_LABEL[t.kind];

/** Como o lançamento era antes de cada alteração. */
export type History = Record<
  string,
  {
    changedAt: string;
    before: {
      account_id: string;
      amount_cents: number;
      occurred_on: string;
      category: string | null;
      description: string | null;
    };
  }[]
>;

interface Props {
  transactions: TransactionRow[];
  accounts: Account[];
  categories: { expense: string[]; income: string[] };
  hasPartner: boolean;
  today: string;
  history?: History;
}

interface EditProps extends Pick<Props, "accounts" | "categories" | "today"> {
  t: TransactionRow;
  title: string;
  /** A outra ponta de uma transferência, quando está na mesma lista. */
  other?: TransactionRow;
}

function EditForm({ t, title, other, accounts, categories, today }: EditProps) {
  const kind = t.kind === "income" ? "income" : "expense";
  // Uma categoria escondida depois continua disponível para quem já a usa.
  const options =
    t.category && !categories[kind].includes(t.category)
      ? [t.category, ...categories[kind]]
      : categories[kind];
  // Conta arquivada só aparece em quem já está nela.
  const usable = (current?: string) =>
    accounts
      .filter((a) => !a.archived || a.id === current)
      .map((a) => ({ value: a.id, label: a.name }));
  const installment = Boolean(t.installment_group);
  const transfer = t.kind === "transfer";
  const money = t.kind === "reimbursement";
  const outgoing = transfer && Number(t.amount_cents) < 0 ? t : other;
  const incoming = transfer && Number(t.amount_cents) > 0 ? t : other;

  return (
    <ModalButton label={`Editar ${title}`} variant="ghost">
      <ActionForm action={editTransaction} submitLabel="Salvar" successMessage="Lançamento atualizado.">
        <input type="hidden" name="transaction" value={t.id} />
        {installment && (
          <p className="text-[0.8125rem] text-ink-muted">
            O valor é desta parcela. Categoria e descrição valem para a compra toda. Para mudar o
            cartão ou a data, desfaça e lance de novo.
          </p>
        )}
        {!money && (
          <MoneyField
            key={`amount-${t.amount_cents}`}
            label="Valor (R$)"
            name="amount"
            defaultValue={asInput(Math.abs(Number(t.amount_cents)))}
            required
          />
        )}
        {transfer ? (
          outgoing &&
          incoming && (
            <>
              <SelectField label="De" name="account" defaultValue={outgoing.account_id} options={usable(outgoing.account_id)} />
              <SelectField label="Para" name="to" defaultValue={incoming.account_id} options={usable(incoming.account_id)} />
            </>
          )
        ) : (
          !installment &&
          !t.refund_of && (
            <SelectField label="Conta ou cartão" name="account" defaultValue={t.account_id} options={usable(t.account_id)} />
          )
        )}
        {!installment && (
          <Field label="Data" name="day" type="date" defaultValue={t.occurred_on} max={today} required />
        )}
        {!transfer && !money && (
          <SelectField
            label="Categoria"
            name="category"
            defaultValue={t.category ?? "Outros"}
            options={toOptions(options)}
          />
        )}
        {!transfer && (
          <Field label="Descrição (opcional)" name="description" maxLength={200} defaultValue={t.description ?? ""} />
        )}
      </ActionForm>
    </ModalButton>
  );
}

function Refund({ t, title, today }: { t: TransactionRow; title: string; today: string }) {
  return (
    <ModalButton label={`Estornar ${title}`} variant="ghost">
      <ActionForm action={addRefund} submitLabel="Registrar estorno" successMessage="Estorno registrado." initialOperationId={randomUUID()}>
        <input type="hidden" name="transaction" value={t.id} />
        <MoneyField label="Valor que voltou (R$)" name="amount" required />
        <Field label="Quando voltou" name="day" type="date" defaultValue={today} max={today} required />
        <p className="text-[0.8125rem] text-ink-muted">
          Volta para a mesma conta e abate o gasto da categoria. Não conta como receita.
        </p>
      </ActionForm>
    </ModalButton>
  );
}

export function Anticipate({ t, title }: { t: Pick<TransactionRow, "installment_group">; title: string }) {
  return (
    <ModalButton label={`Antecipar parcelas de ${title}`} variant="ghost">
      <ActionForm action={anticipateInstallments} submitLabel="Antecipar" successMessage="Parcelas antecipadas." initialOperationId={randomUUID()}>
        <input type="hidden" name="group" value={t.installment_group!} />
        <Field label="Quantas parcelas (as últimas)" name="count" type="number" min={1} max={23} inputMode="numeric" defaultValue={1} required />
        <MoneyField label="Desconto recebido (opcional)" name="discount" />
        <p className="text-[0.8125rem] text-ink-muted">Elas passam a pesar hoje, na fatura aberta.</p>
      </ActionForm>
    </ModalButton>
  );
}

function Changes({ entries, accounts }: { entries: History[string]; accounts: Account[] }) {
  const names = new Map(accounts.map((a) => [a.id, a.name]));
  return (
    <Disclosure label={`Ver alterações (${entries.length})`}>
      <ul className="list-disc pl-5 text-[0.8125rem] text-ink-muted">
        {entries.map((entry, i) => (
          <li key={i} className="break-words">
            Antes de {new Date(entry.changedAt).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })}:{" "}
            {[
              formatBRL(Number(entry.before.amount_cents)),
              shortDay(entry.before.occurred_on),
              names.get(entry.before.account_id),
              entry.before.category,
              entry.before.description,
            ]
              .filter(Boolean)
              .join(" · ")}
          </li>
        ))}
      </ul>
    </Disclosure>
  );
}

export function TransactionList({
  transactions,
  accounts,
  categories,
  hasPartner,
  today,
  history = {},
}: Props) {
  const names = new Map(accounts.map((a) => [a.id, a.name]));
  return (
    <ul className="divide-y divide-line">
      {transactions.map((t) => {
        const cents = Number(t.amount_cents);
        const title = t.description || t.category || kindLabel(t) || "Lançamento";
        const label = t.installment_group
          ? `${title} (${t.installment_no}/${t.installment_count})`
          : title;
        const other = t.transfer_id
          ? transactions.find((o) => o.transfer_id === t.transfer_id && o.id !== t.id)
          : undefined;
        const shared = Boolean(t.split || t.couple_space_id);
        const value = cents > 0 ? `+${formatBRL(cents)}` : formatBRL(cents);
        const meta = [
          shortDay(t.occurred_on),
          names.get(t.account_id),
          kindLabel(t) ?? t.category,
          t.couple_space_id && "do casal",
          t.split && `${formatBRL(t.split.other_cents)} de ${t.split.with}`,
          t.occurred_on > today && "parcela futura",
        ]
          .filter(Boolean)
          .join(" · ");
        return (
          <li key={t.id} className="py-2">
            <DetailRow
              title={label}
              summary={
                <>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold break-words">{label}</span>
                    <span className="block text-[0.8125rem] break-words text-ink-muted">{meta}</span>
                  </span>
                  {/* Gasto comum nunca é vermelho. */}
                  <span className={amountClass}>{value}</span>
                </>
              }
            >
              <p className={`text-2xl ${amountClass}`}>{value}</p>
              <Facts
                items={[
                  ["Data", shortDay(t.occurred_on)],
                  ["Conta ou cartão", names.get(t.account_id)],
                  ["Categoria", kindLabel(t) ?? t.category],
                  ["Parcela", t.installment_group && `${t.installment_no} de ${t.installment_count}`],
                  ["Dividido", t.split && `${formatBRL(t.split.other_cents)} de ${t.split.with}`],
                ]}
              />
              {hasPartner && t.kind === "expense" && !t.split && (
                <CoupleExpenseButton id={t.id} title={title} couple={Boolean(t.couple_space_id)} />
              )}
              <EditForm t={t} title={label} other={other} accounts={accounts} categories={categories} today={today} />
              {t.kind === "expense" && !shared && <Refund t={t} title={label} today={today} />}
              {t.installment_group && t.installment_no! < t.installment_count! && (
                <Anticipate t={t} title={label} />
              )}
              {history[t.id] && <Changes entries={history[t.id]!} accounts={accounts} />}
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
                text="Desfazer lançamento"
              />
            </DetailRow>
          </li>
        );
      })}
    </ul>
  );
}
