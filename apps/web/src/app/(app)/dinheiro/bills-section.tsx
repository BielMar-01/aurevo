import { describeBillRule, dueAtFromDay, dueStatus, formatBRL } from "@aurevo/core";
import { randomUUID } from "node:crypto";
import { ActionButton } from "@/components/action-button";
import { ActionForm } from "@/components/action-form";
import { ConfirmDeleteButton } from "@/components/delete-button";
import { Field, MoneyField, SelectField } from "@/components/fields";
import { shortDay } from "@/lib/format-day";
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
import { amountClass, Disclosure, Section, toOptions } from "./ui";

type Money = Awaited<ReturnType<typeof loadMoney>>;

interface RowProps {
  bill: Bill;
  accounts: { id: string; name: string }[];
  today: string;
  couple?: Money["couple"];
}

/** Os dois nomes que podem pagar uma conta da casa. */
const payers = (couple: NonNullable<Money["couple"]>) => [
  { value: couple.myUserId, label: "Você" },
  ...(couple.partner ? [{ value: couple.partner.userId, label: couple.partner.name }] : []),
];

function Sharing({ bill, couple }: { bill: Bill; couple: NonNullable<Money["couple"]> }) {
  const partner = couple.partner;
  if (!partner) return null;
  return (
    <div className="mt-3 flex flex-col gap-2 border-t border-line pt-2">
      {bill.shared && (
        <ActionForm action={setBillPayer} submitLabel="Salvar quem paga" className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="bill" value={bill.id} />
          <SelectField
            label="Quem paga"
            name="payer"
            aria-label={`Quem paga ${bill.title}`}
            defaultValue={bill.payerId ?? undefined}
            options={payers(couple)}
          />
        </ActionForm>
      )}
      {bill.mine && !bill.income && (
        <div className="flex flex-wrap items-center gap-2">
          <ActionButton
            action={setBillShared.bind(null, bill.id, !bill.shared)}
            question={
              bill.shared
                ? `Deixar "${bill.title}" só sua? ${partner.name} deixa de ver.`
                : `Compartilhar "${bill.title}" com o casal? ${partner.name} vê nome, valor e data. Quando alguém pagar, entra no acerto.`
            }
            className="button-ghost"
          >
            {bill.shared ? "Deixar só minha" : "Compartilhar com o casal"}
          </ActionButton>
        </div>
      )}
    </div>
  );
}

function BillRow({ bill, accounts, today, couple }: RowProps) {
  const status = dueStatus(dueAtFromDay(bill.dueDay)!, new Date(`${today}T15:00:00Z`));
  const verb = bill.income ? "previsto para " : "vence ";
  const late = status === "overdue" && !bill.paused;
  const lateLabel = bill.income ? "ainda não chegou, previsto para " : "atrasada, venceu ";
  return (
    <li className="py-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1">
          <p className="font-semibold break-words">{bill.title}</p>
          <p className={`text-[13px] ${late && !bill.income ? "font-semibold text-negative" : "text-ink-muted"}`}>
            {bill.paused && "pausada · "}
            {late ? lateLabel : verb}
            {status === "today" && !late ? "hoje" : shortDay(bill.dueDay)}
            {bill.rule && ` · ${describeBillRule(bill.rule).toLowerCase()}`}
          </p>
          {bill.shared && (
            <p className="text-[13px] text-ink-muted">
              Da casa · quem paga:{" "}
              {bill.payerId === couple?.myUserId ? "você" : (couple?.partner?.name ?? "ninguém")}
            </p>
          )}
          {bill.timesThisMonth > 1 && !bill.paused && !bill.income && (
            <p className="text-[13px] text-ink-muted">
              {bill.timesThisMonth} vencimentos até o fim do mês entram no cálculo.
            </p>
          )}
        </div>
        <p className={amountClass}>{formatBRL(bill.amountCents)}</p>
        {bill.canDelete && (
          <ConfirmDeleteButton
            action={deleteBill.bind(null, bill.id)}
            label={bill.income ? `Excluir receita esperada: ${bill.title}` : `Excluir conta a pagar: ${bill.title}`}
            question={
              bill.rule
                ? `Excluir "${bill.title}"? A repetição também acaba.`
                : `Excluir "${bill.title}"?`
            }
          />
        )}
      </div>
      {accounts.length > 0 && !bill.paused && (
        <ActionForm
          action={payBill}
          submitLabel={bill.income ? "Recebi" : "Pagar"}
          className="mt-2 flex flex-wrap items-end gap-2"
        >
          <input type="hidden" name="bill" value={bill.id} />
          <SelectField
            label={bill.income ? "Entrou em" : "Pagar com"}
            name="account"
            aria-label={bill.income ? `${bill.title} entrou em` : `Pagar ${bill.title} com`}
            options={accounts.map((a) => ({ value: a.id, label: a.name }))}
          />
        </ActionForm>
      )}
      <Disclosure label={`Editar ${bill.title}`}>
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
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <ActionButton action={setBillPaused.bind(null, bill.id, !bill.paused)} className="button-ghost">
            {bill.paused ? "Retomar" : "Pausar"}
          </ActionButton>
          <span className="text-[13px] text-ink-muted">
            {bill.paused
              ? "Volta a entrar no cálculo e nos alertas."
              : "Pausada, fica fora do cálculo e dos alertas."}
          </span>
        </div>
        {couple && <Sharing bill={bill} couple={couple} />}
      </Disclosure>
    </li>
  );
}

function AddBill({ income, categories }: { income: boolean; categories: Money["categories"] }) {
  const options = income ? categories.income : categories.expense;
  const preferred = income ? "Salário" : "Moradia";
  const label = income ? "Adicionar receita esperada" : "Adicionar conta a pagar";
  return (
    <Disclosure label={label}>
      <ActionForm action={createBill} submitLabel={label} initialOperationId={randomUUID()}>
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
    </Disclosure>
  );
}

export function BillsSection({
  unpaidBills,
  pausedBills,
  paidByOthers,
  couple,
  accounts,
  today,
  categories,
}: Pick<
  Money,
  "unpaidBills" | "pausedBills" | "paidByOthers" | "couple" | "accounts" | "today" | "categories"
>) {
  const options = activeAccounts(accounts);
  const bills = [...unpaidBills, ...pausedBills];
  return (
    <Section title="Contas a pagar">
      {bills.length === 0 && <p className="mt-3 text-ink-muted">Nenhuma conta em aberto.</p>}
      <ul className="divide-y divide-line">
        {bills.map((bill) => (
          <BillRow key={bill.id} bill={bill} accounts={options} today={today} couple={couple} />
        ))}
      </ul>
      {paidByOthers.length > 0 && (
        <Disclosure label={`Da casa, pagas por ${couple?.partner?.name ?? "outra pessoa"} (${paidByOthers.length})`}>
          <p className="text-[13px] text-ink-muted">Não pesam no seu dinheiro livre. Se você pagar, entra no acerto.</p>
          <ul className="divide-y divide-line">
            {paidByOthers.map((bill) => (
              <BillRow key={bill.id} bill={bill} accounts={options} today={today} couple={couple} />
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
