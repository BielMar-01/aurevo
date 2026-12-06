import { ACCOUNT_KINDS, formatBRL } from "@aurevo/core";
import { randomUUID } from "node:crypto";
import { ActionButton } from "@/components/action-button";
import { ActionForm } from "@/components/action-form";
import { ConfirmDeleteButton } from "@/components/delete-button";
import { DetailRow } from "@/components/detail-row";
import Link from "next/link";
import { Field, MoneyField, SelectField } from "@/components/fields";
import { shortDay } from "@/lib/format-day";
import { asInput } from "@/lib/money-input-value";
import { activeAccounts, type Account, type CardAccount, type loadMoney } from "@/lib/server/money";
import { deleteAccount, payInvoice, setAccountArchived, updateAccount } from "./actions";
import { AddAccountForm } from "./add-account-form";
import { CardFields } from "./card-fields";
import { amountClass, Disclosure, ModalButton, Section } from "./ui";

type Money = Awaited<ReturnType<typeof loadMoney>>;

const withYear = (day: string) => `${shortDay(day)} de ${day.slice(0, 4)}`;

/** RN-063: fatura fechada, aberta e o que ainda vem de parcelas. */
export function CardDetails({ card }: { card: CardAccount }) {
  const { invoices, limitCents } = card;
  const later = invoices?.laterCents ?? -card.totalCents - card.dueThisMonthCents;
  return (
    <div className="w-full text-[0.8125rem] text-ink-muted">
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
          {formatBRL(Math.max(0, limitCents + Math.min(0, card.totalCents)))}
        </p>
      )}
    </div>
  );
}

export function Forecast({ card }: { card: CardAccount }) {
  if (card.forecast.length === 0) return null;
  return (
    <Disclosure label={`Próximas faturas de ${card.name}`}>
      <ul className="divide-y divide-line">
        {card.forecast.map((invoice) => (
          <li key={invoice.closesOn} className="flex items-center justify-between gap-3 py-2">
            <span>
              Fecha {withYear(invoice.closesOn)}
              {invoice.dueDay && (
                <span className="block text-[0.8125rem] text-ink-muted">vence {shortDay(invoice.dueDay)}</span>
              )}
            </span>
            <span className={amountClass}>{formatBRL(invoice.cents)}</span>
          </li>
        ))}
      </ul>
      <p className="text-[0.8125rem] text-ink-muted">Só o que já foi lançado, como as parcelas.</p>
    </Disclosure>
  );
}

export function PayInvoice({ card, sources }: { card: CardAccount; sources: Account[] }) {
  const owed = card.invoices?.closedCents || card.dueThisMonthCents;
  if (owed <= 0 || sources.length === 0) return null;
  return (
    <ModalButton label={`Pagar fatura do ${card.name}`} variant="ghost">
      <ActionForm
        action={payInvoice}
        submitLabel="Registrar pagamento"
        successMessage="Pagamento registrado."
        initialOperationId={randomUUID()}
      >
        <input type="hidden" name="card" value={card.id} />
        <MoneyField
          key={`pay-${owed}`}
          label="Quanto vai pagar (R$)"
          name="amount"
          defaultValue={asInput(owed)}
          required
        />
        <SelectField label="Pagar com" name="from" options={sources.map((a) => ({ value: a.id, label: a.name }))} />
        <MoneyField label="Juros e encargos cobrados (opcional)" name="fees" />
        <p className="text-[0.8125rem] text-ink-muted">
          Pode pagar só uma parte: o resto continua na fatura. Os juros que o banco cobrar entram
          como gasto no cartão. A Aurevo só registra, não paga nada.
        </p>
      </ActionForm>
    </ModalButton>
  );
}

function AccountRow({ account, money }: { account: Account; money: Pick<Money, "accounts" | "cards"> }) {
  const card = money.cards.find((c) => c.id === account.id);
  const parent = account.parentId && money.accounts.find((a) => a.id === account.parentId);
  const sources = activeAccounts(money.accounts).filter((a) => a.kind !== "credit_card");

  const amount = card
    ? card.totalCents > 0
      ? formatBRL(card.totalCents)
      : // O que pesa neste mês; as parcelas seguintes aparecem nos detalhes e em Cartões.
        `Fatura ${formatBRL(card.dueThisMonthCents)}`
    : parent
      ? `Gastos ${formatBRL(Math.max(0, -account.balanceCents))}`
      : formatBRL(account.balanceCents);

  return (
    <li className="py-2">
      <DetailRow
        title={account.name}
        summary={
          <>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold break-words">{account.name}</span>
              <span className="block text-[0.8125rem] text-ink-muted">
                {parent ? `Cartão adicional de ${parent.name}` : ACCOUNT_KINDS[account.kind]}
                {account.kind === "savings" && " · não entra no dinheiro livre"}
                {account.archived && " · arquivada, mas voltou a ter saldo"}
              </span>
            </span>
            <span className={amountClass}>{amount}</span>
          </>
        }
      >
        <p className={`text-2xl ${amountClass}`}>{amount}</p>
        {card && (
          <>
            <CardDetails card={card} />
            <PayInvoice card={card} sources={sources} />
            <Forecast card={card} />
          </>
        )}
        <ModalButton label={`Editar ${account.name}`} variant="ghost">
          <ActionForm action={updateAccount} submitLabel="Salvar conta" successMessage="Conta atualizada.">
            <input type="hidden" name="account" value={account.id} />
            <input type="hidden" name="kind" value={account.kind} />
            {parent && <input type="hidden" name="additional" value="1" />}
            <Field label="Nome" name="name" maxLength={60} defaultValue={account.name} required />
            <MoneyField
              key={`opening-${account.id}-${account.openingCents}`}
              label={account.kind === "credit_card" ? "Quanto devia no começo (R$)" : "Valor inicial (R$)"}
              name="opening"
              defaultValue={asInput(account.kind === "credit_card" ? -account.openingCents : account.openingCents)}
            />
            <p className="text-[0.8125rem] text-ink-muted">
              {account.kind === "credit_card"
                ? "O que se deve hoje é esse valor mais as compras lançadas."
                : "O saldo de hoje é esse valor mais os lançamentos: ao mudar o valor inicial, o saldo muda na mesma quantia."}
            </p>
            {card && <CardFields {...card} />}
          </ActionForm>
        </ModalButton>
        {!account.archived && (
          <div className="flex flex-wrap items-center gap-2">
            <ActionButton
              action={setAccountArchived.bind(null, account.id, true)}
              question={`Arquivar "${account.name}"? O histórico continua, mas ela deixa de aceitar lançamentos.`}
              className="button-ghost"
            >
              Arquivar
            </ActionButton>
            <span className="text-[0.8125rem] text-ink-muted">Para contas encerradas, com saldo zero.</span>
          </div>
        )}
        <ConfirmDeleteButton
          action={deleteAccount.bind(null, account.id)}
          label={`Excluir conta: ${account.name}`}
          question={`Excluir a conta "${account.name}"?`}
          text="Excluir conta"
        />
      </DetailRow>
      {/* O essencial da fatura continua à vista. */}
      {card?.invoices && card.invoices.closedCents > 0 && (
        <p className={`text-[0.8125rem] ${card.invoices.overdue ? "font-semibold text-negative" : "text-ink-muted"}`}>
          Fatura fechada: {formatBRL(card.invoices.closedCents)}
          {card.invoices.closedDueDay &&
            ` · ${card.invoices.overdue ? "atrasada, venceu" : "vence"} ${shortDay(card.invoices.closedDueDay)}`}
        </p>
      )}
    </li>
  );
}

export function AccountsSection(money: Pick<Money, "accounts" | "cards" | "archived">) {
  const mainCards = activeAccounts(money.accounts).filter((a) => a.kind === "credit_card" && !a.parentId);
  return (
    <Section title="Contas e cartões">
      <ul className="divide-y divide-line">
        {money.accounts.map((account) => (
          <AccountRow key={account.id} account={account} money={money} />
        ))}
      </ul>
      {mainCards.length > 0 && (
        <Link href="/dinheiro/cartoes" className="mt-2 flex min-h-11 items-center font-semibold text-brand">
          Ver cartões e parcelas
        </Link>
      )}
      <ModalButton label="Adicionar conta ou cartão" variant="primary">
        <AddAccountForm
          operationId={randomUUID()}
          mainCards={mainCards.map(({ id, name }) => ({ id, name }))}
        />
      </ModalButton>
      {money.archived.length > 0 && (
        <Disclosure label={`Contas arquivadas (${money.archived.length})`}>
          <ul className="divide-y divide-line">
            {money.archived.map((account) => (
              <li key={account.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="min-w-0 break-words">{account.name}</span>
                <ActionButton action={setAccountArchived.bind(null, account.id, false)} className="button-ghost">
                  Reativar {account.name}
                </ActionButton>
              </li>
            ))}
          </ul>
        </Disclosure>
      )}
    </Section>
  );
}
