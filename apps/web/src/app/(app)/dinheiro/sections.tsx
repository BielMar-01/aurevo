import { formatBRL } from "@aurevo/core";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { ConfirmDeleteButton } from "@/components/delete-button";
import { Field, MoneyField, SelectField } from "@/components/fields";
import { activeAccounts, type loadMoney } from "@/lib/server/money";
import { createReceivable, deleteReceivable, settleReceivable } from "./actions";
import { TransactionList } from "./transaction-list";
import { amountClass, ModalButton, Section } from "./ui";

type Money = Awaited<ReturnType<typeof loadMoney>>;

export function ReceivablesSection({ receivables, accounts }: Pick<Money, "receivables" | "accounts">) {
  const destinations = activeAccounts(accounts).filter((a) => a.kind !== "credit_card");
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
                {r.reason && <p className="text-[0.8125rem] break-words text-ink-muted">{r.reason}</p>}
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
              <ModalButton
                label="Recebi"
                ariaLabel={`Recebi de ${r.debtor_name}`}
                title={`Receber de ${r.debtor_name}`}
                variant="ghost"
              >
                <ActionForm
                  action={settleReceivable}
                  submitLabel="Confirmar recebimento"
                  successMessage={`Recebimento registrado: ${r.debtor_name}.`}
                >
                  <input type="hidden" name="receivable" value={r.id} />
                  <p className={`text-2xl text-positive ${amountClass}`}>{formatBRL(Number(r.amount_cents))}</p>
                  <SelectField
                    label="Entrou em"
                    name="account"
                    options={destinations.map((a) => ({ value: a.id, label: a.name }))}
                  />
                </ActionForm>
              </ModalButton>
            )}
          </li>
        ))}
      </ul>
      <ModalButton label="Anotar quem me deve" variant="primary">
        <ActionForm
          action={createReceivable}
          submitLabel="Anotar"
          successMessage="Anotado em Quem me deve."
          initialOperationId={randomUUID()}
        >
          <Field label="Quem" name="debtor" maxLength={80} required />
          <MoneyField label="Quanto (R$)" name="amount" required />
          <Field label="Motivo (opcional)" name="reason" maxLength={200} />
        </ActionForm>
      </ModalButton>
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
