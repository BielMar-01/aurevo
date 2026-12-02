import { describeBillRule, dueAtFromDay, dueStatus, formatBRL } from "@aurevo/core";
import { randomUUID } from "node:crypto";
import { ActionButton } from "@/components/action-button";
import { ActionForm } from "@/components/action-form";
import { ConfirmDeleteButton } from "@/components/delete-button";
import { DetailRow, Facts } from "@/components/detail-row";
import { Field, MoneyField, SelectField } from "@/components/fields";
import { shortDay } from "@/lib/format-day";
import { HOME_LABEL, type Home } from "@/lib/server/couple";
import { asInput } from "@/lib/money-input-value";
import { activeAccounts, type Bill, type loadMoney } from "@/lib/server/money";
import {
  createBill,
  deleteBill,
  payBill,
  setBillPaused,
  setBillPayer,
  setBillShared,
  updateBill,
} from "./actions";
import { BillRepeatFields } from "./bill-fields";
import { amountClass, Disclosure, ModalButton, Section, toOptions } from "./ui";

type Money = Awaited<ReturnType<typeof loadMoney>>;

interface RowProps {
  bill: Bill;
  accounts: { id: string; name: string }[];
  today: string;
  /** Ausente nas receitas esperadas, que não se compartilham. */
  homes?: Home[];
  myUserId?: string;
}

const HOUSE = { couple: "Da casa", family: "Da família" } as const;

function Sharing({ bill, homes }: { bill: Bill; homes: Home[] }) {
  const current = homes.find((h) => h.kind === bill.space);
  // Receitas não se compartilham, e só quem criou muda quem vê.
  const targets = !bill.space && bill.mine && !bill.income ? homes.filter((h) => h.hasOthers) : [];
  if (!current && targets.length === 0) return null;
  return (
    <div className="mt-3 flex flex-col gap-2 border-t border-line pt-2">
      {current && (
        <ActionForm
          action={setBillPayer}
          submitLabel="Salvar quem paga"
          successMessage="Quem paga foi salvo."
          className="flex flex-wrap items-end gap-2"
        >
          <input type="hidden" name="bill" value={bill.id} />
          <SelectField
            label="Quem paga"
            name="payer"
            aria-label={`Quem paga ${bill.title}`}
            defaultValue={bill.payerId ?? undefined}
            options={current.payers}
          />
        </ActionForm>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {current && bill.mine && (
          <ActionButton
            action={setBillShared.bind(null, bill.id, false, current.kind)}
            question={`Deixar "${bill.title}" só sua? Ninguém mais vai vê-la.`}
            className="button-ghost"
          >
            Deixar só minha
          </ActionButton>
        )}
        {targets.map((home) => (
          <ActionButton
            key={home.kind}
            action={setBillShared.bind(null, bill.id, true, home.kind)}
            question={`Compartilhar "${bill.title}" com ${HOME_LABEL[home.kind]}? Nome, valor e data ficam visíveis para ${home.seenBy}.${
              home.kind === "couple" ? " Quando alguém pagar, entra no acerto." : ""
            }`}
            className="button-ghost"
          >
            Compartilhar com {HOME_LABEL[home.kind]}
          </ActionButton>
        ))}
      </div>
    </div>
  );
}

/** Quem paga uma conta da casa, como aparece na tela. */
function payerName(bill: Bill, homes: Home[], myUserId?: string) {
  if (bill.payerId === myUserId) return "você";
  const home = homes.find((h) => h.kind === bill.space);
  return home?.payers.find((p) => p.value === bill.payerId)?.label ?? "ninguém";
}

function BillRow({ bill, accounts, today, homes = [], myUserId }: RowProps) {
  const status = dueStatus(dueAtFromDay(bill.dueDay)!, new Date(`${today}T15:00:00Z`));
  const verb = bill.income ? "previsto para " : "vence ";
  const late = status === "overdue" && !bill.paused;
  const lateLabel = bill.income ? "ainda não chegou, previsto para " : "atrasada, venceu ";
  return (
    <li className="py-2">
      <DetailRow
        title={bill.title}
        summary={
          <>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold break-words">{bill.title}</span>
              <span
                className={`block text-[0.8125rem] ${late && !bill.income ? "font-semibold text-negative" : "text-ink-muted"}`}
              >
                {bill.paused && "pausada · "}
                {late ? lateLabel : verb}
                {status === "today" && !late ? "hoje" : shortDay(bill.dueDay)}
                {bill.rule && ` · ${describeBillRule(bill.rule).toLowerCase()}`}
              </span>
              {bill.space && (
                <span className="block text-[0.8125rem] text-ink-muted">
                  {HOUSE[bill.space]} · quem paga: {payerName(bill, homes, myUserId)}
                </span>
              )}
              {bill.timesInPeriod > 1 && !bill.paused && !bill.income && (
                <span className="block text-[0.8125rem] text-ink-muted">
                  {bill.timesInPeriod} vencimentos no período entram no cálculo.
                </span>
              )}
            </span>
            <span className={amountClass}>{formatBRL(bill.amountCents)}</span>
          </>
        }
      >
        <Facts
          items={[
            ["Valor", formatBRL(bill.amountCents)],
            [bill.income ? "Previsto para" : "Vencimento", shortDay(bill.dueDay)],
            ["Repetição", bill.rule ? describeBillRule(bill.rule) : "Uma vez só"],
            ["Categoria", bill.category],
            ["Quem paga", bill.space && payerName(bill, homes, myUserId)],
          ]}
        />
        <ModalButton label={`Editar ${bill.title}`} variant="ghost">
          <ActionForm action={updateBill} submitLabel="Salvar alterações" successMessage="Alterações salvas.">
            <input type="hidden" name="bill" value={bill.id} />
            <Field label="O que é" name="title" maxLength={200} defaultValue={bill.title} required />
            <MoneyField
              key={`bill-${bill.id}-${bill.amountCents}`}
              label="Valor (R$)"
              name="amount"
              defaultValue={asInput(bill.amountCents)}
              required
            />
            <Field label="Próxima data" name="day" type="date" defaultValue={bill.dueDay} required />
            <BillRepeatFields rule={bill.rule} />
          </ActionForm>
        </ModalButton>
        <div className="flex flex-wrap items-center gap-2">
          <ActionButton action={setBillPaused.bind(null, bill.id, !bill.paused)} className="button-ghost">
            {bill.paused ? "Retomar" : "Pausar"}
          </ActionButton>
          <span className="text-[0.8125rem] text-ink-muted">
            {bill.paused
              ? "Volta a entrar no cálculo e nos alertas."
              : "Pausada, fica fora do cálculo e dos alertas."}
          </span>
        </div>
        <Sharing bill={bill} homes={homes} />
        {bill.canDelete && (
          <ConfirmDeleteButton
            action={deleteBill.bind(null, bill.id)}
            label={bill.income ? `Excluir receita esperada: ${bill.title}` : `Excluir conta a pagar: ${bill.title}`}
            question={
              bill.rule
                ? `Excluir "${bill.title}"? A repetição também acaba.`
                : `Excluir "${bill.title}"?`
            }
            text="Excluir"
          />
        )}
      </DetailRow>
      {accounts.length > 0 && !bill.paused && (
        <ModalButton
          label={bill.income ? "Recebi" : "Pagar"}
          ariaLabel={`${bill.income ? "Recebi" : "Pagar"}: ${bill.title}`}
          title={`${bill.income ? "Receber" : "Pagar"} ${bill.title}`}
          variant="ghost"
        >
          <ActionForm
            action={payBill}
            submitLabel={bill.income ? "Confirmar recebimento" : "Confirmar pagamento"}
            successMessage={`${bill.income ? "Recebimento" : "Pagamento"} registrado: ${bill.title}.`}
          >
            <input type="hidden" name="bill" value={bill.id} />
            <p className={`text-2xl ${amountClass}`}>{formatBRL(bill.amountCents)}</p>
            <SelectField
              label={bill.income ? "Entrou em" : "Pagar com"}
              name="account"
              options={accounts.map((a) => ({ value: a.id, label: a.name }))}
            />
          </ActionForm>
        </ModalButton>
      )}
    </li>
  );
}

function AddBill({ income, categories }: { income: boolean; categories: Money["categories"] }) {
  const options = income ? categories.income : categories.expense;
  const preferred = income ? "Salário" : "Moradia";
  const label = income ? "Adicionar receita esperada" : "Adicionar conta a pagar";
  return (
    <ModalButton label={label} title={income ? "Nova receita prevista" : "Nova conta a pagar"} variant="primary">
      <ActionForm
        action={createBill}
        submitLabel={label}
        successMessage={income ? "Receita prevista adicionada." : "Conta a pagar adicionada."}
        initialOperationId={randomUUID()}
      >
        {income && <input type="hidden" name="income" value="1" />}
        <Field label="O que é" name="title" maxLength={200} required />
        <MoneyField label="Valor (R$)" name="amount" required />
        <Field label={income ? "Quando deve entrar" : "Vencimento"} name="day" type="date" required />
        <SelectField
          label="Categoria"
          name="category"
          options={toOptions(options)}
          defaultValue={options.includes(preferred) ? preferred : "Outros"}
        />
        <BillRepeatFields />
      </ActionForm>
    </ModalButton>
  );
}

export function BillsSection({
  unpaidBills,
  pausedBills,
  paidByOthers,
  homes,
  myUserId,
  accounts,
  today,
  categories,
}: Pick<
  Money,
  | "unpaidBills"
  | "pausedBills"
  | "paidByOthers"
  | "homes"
  | "myUserId"
  | "accounts"
  | "today"
  | "categories"
>) {
  const options = activeAccounts(accounts);
  const bills = [...unpaidBills, ...pausedBills];
  const others = [...new Set(paidByOthers.map((bill) => payerName(bill, homes, myUserId)))];
  const paidBy = others.length === 1 && others[0] !== "ninguém" ? others[0] : "outras pessoas";
  return (
    <Section title="Contas a pagar">
      {bills.length === 0 && <p className="mt-3 text-ink-muted">Nenhuma conta em aberto.</p>}
      <ul className="divide-y divide-line">
        {bills.map((bill) => (
          <BillRow key={bill.id} bill={bill} accounts={options} today={today} homes={homes} myUserId={myUserId} />
        ))}
      </ul>
      {paidByOthers.length > 0 && (
        <Disclosure label={`Da casa, pagas por ${paidBy} (${paidByOthers.length})`}>
          <p className="text-[0.8125rem] text-ink-muted">
            Não pesam no seu dinheiro livre.
            {paidByOthers.some((b) => b.space === "couple") && " Se você pagar uma do casal, entra no acerto."}
          </p>
          <ul className="divide-y divide-line">
            {paidByOthers.map((bill) => (
              <BillRow key={bill.id} bill={bill} accounts={options} today={today} homes={homes} myUserId={myUserId} />
            ))}
          </ul>
        </Disclosure>
      )}
      <AddBill income={false} categories={categories} />
    </Section>
  );
}

export function ExpectedIncomeSection({
  expectedIncome,
  accounts,
  today,
  categories,
}: Pick<Money, "expectedIncome" | "accounts" | "today" | "categories">) {
  // Dinheiro não entra no cartão.
  const options = activeAccounts(accounts).filter((a) => a.kind !== "credit_card");
  return (
    <Section title="Receitas esperadas">
      <p className="mt-1 text-ink-muted">
        {expectedIncome.length === 0
          ? "Anote o que está para entrar, como o salário."
          : "Só entram no dinheiro livre depois de recebidas."}
      </p>
      <ul className="divide-y divide-line">
        {expectedIncome.map((bill) => (
          <BillRow key={bill.id} bill={bill} accounts={options} today={today} />
        ))}
      </ul>
      <AddBill income categories={categories} />
    </Section>
  );
}
