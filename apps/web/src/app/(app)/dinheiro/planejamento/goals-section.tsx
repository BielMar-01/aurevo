import { formatBRL, goalPercent, goalReserveCents, isGoalLate, monthsToGoal } from "@aurevo/core";
import { randomUUID } from "node:crypto";
import { ActionForm } from "@/components/action-form";
import { ConfirmDeleteButton } from "@/components/delete-button";
import { Field, MoneyField, SelectField } from "@/components/fields";
import { shortDay } from "@/lib/format-day";
import { asInput } from "@/lib/money-input-value";
import type { Account, GoalRow } from "@/lib/server/money";
import { contributeGoal, createGoal, deleteGoal, updateGoal, withdrawGoal } from "../planning-actions";
import { Disclosure, Section } from "../ui";

function GoalFields({ goal }: { goal?: GoalRow }) {
  return (
    <>
      <Field label="Nome da meta" name="name" maxLength={60} defaultValue={goal?.name} required />
      <MoneyField
        label="Quanto quer juntar (R$)"
        name="target"
        defaultValue={goal ? asInput(goal.targetCents) : ""}
        required
      />
      <MoneyField
        label="Aporte por mês (R$)"
        name="monthly"
        defaultValue={goal ? asInput(goal.monthlyCents) : ""}
      />
      <Field label="Prazo (opcional)" name="deadline" type="date" defaultValue={goal?.deadline ?? ""} />
    </>
  );
}

export function GoalsSection({
  goals,
  accounts,
  today,
}: {
  goals: GoalRow[];
  accounts: Account[];
  today: string;
}) {
  const active = accounts.filter((a) => !a.archived);
  const sources = active.filter((a) => a.kind === "checking" || a.kind === "wallet");
  const savings = active.filter((a) => a.kind === "savings");
  const options = (list: Account[]) => list.map((a) => ({ value: a.id, label: a.name }));

  return (
    <Section title="Metas">
      {goals.length === 0 && <p className="mt-2 text-ink-muted">Nenhuma meta ainda.</p>}
      <ul className="divide-y divide-line">
        {goals.map((goal) => {
          const months = monthsToGoal(goal);
          const reserve = goalReserveCents(goal);
          const percent = goalPercent(goal);
          return (
            <li key={goal.id} className="py-3">
              <div className="flex items-center gap-2">
                <p className="min-w-0 flex-1 font-semibold break-words">{goal.name}</p>
                <ConfirmDeleteButton
                  action={deleteGoal.bind(null, goal.id)}
                  label={`Excluir meta: ${goal.name}`}
                  question={`Excluir a meta "${goal.name}"? O dinheiro já guardado continua na poupança.`}
                />
              </div>
              <div
                role="progressbar"
                aria-label={`Progresso de ${goal.name}`}
                aria-valuenow={percent}
                aria-valuemin={0}
                aria-valuemax={100}
                className="h-2 overflow-hidden rounded-full bg-surface-300"
              >
                <div className="h-full bg-brand" style={{ width: `${percent}%` }} />
              </div>
              <p className="mt-1 text-ink-muted">
                {formatBRL(goal.savedCents)} de {formatBRL(goal.targetCents)} ({percent}%)
                {months === 0
                  ? " · meta alcançada"
                  : months !== null && ` · ${months} ${months === 1 ? "mês" : "meses"} no ritmo planejado`}
                {goal.deadline && ` · prazo ${shortDay(goal.deadline)} de ${goal.deadline.slice(0, 4)}`}
              </p>
              {reserve > 0 && (
                <p className="text-[13px] text-ink-muted">
                  Reservado no dinheiro livre neste mês: {formatBRL(reserve)}.
                </p>
              )}
              {isGoalLate(goal, today) && (
                <p className="mt-1 rounded-md bg-warning-soft px-3 py-1 text-warning">
                  No ritmo atual, não fecha no prazo.
                </p>
              )}
              <Disclosure label={`Guardar em ${goal.name}`}>
                {savings.length === 0 || sources.length === 0 ? (
                  <p className="text-ink-muted">
                    Para guardar, cadastre em Resumo uma conta corrente ou carteira e uma Poupança.
                  </p>
                ) : (
                  <ActionForm
                    action={contributeGoal}
                    submitLabel="Guardar"
                    successMessage="Aporte registrado."
                    initialOperationId={randomUUID()}
                  >
                    <input type="hidden" name="goal" value={goal.id} />
                    <MoneyField label="Valor (R$)" name="amount" required />
                    <SelectField label="Sai de" name="from" options={options(sources)} />
                    <SelectField label="Vai para" name="to" options={options(savings)} />
                    <p className="text-[13px] text-ink-muted">
                      É registrado como transferência. Para desfazer, desfaça a transferência.
                    </p>
                  </ActionForm>
                )}
              </Disclosure>
              {goal.savedCents > 0 && savings.length > 0 && sources.length > 0 && (
                <Disclosure label={`Retirar de ${goal.name}`}>
                  <ActionForm
                    action={withdrawGoal}
                    submitLabel="Retirar"
                    successMessage="Retirada registrada."
                    initialOperationId={randomUUID()}
                  >
                    <input type="hidden" name="goal" value={goal.id} />
                    <MoneyField label="Quanto retirar (R$)" name="amount" required />
                    <SelectField label="Sai da poupança" name="from" options={options(savings)} />
                    <SelectField label="Volta para" name="to" options={options(sources)} />
                    <p className="text-[13px] text-ink-muted">
                      É uma transferência de volta; o guardado nesta meta diminui.
                    </p>
                  </ActionForm>
                </Disclosure>
              )}
              <Disclosure label={`Editar meta ${goal.name}`}>
                <ActionForm action={updateGoal} submitLabel="Salvar meta" successMessage="Meta atualizada.">
                  <input type="hidden" name="goal" value={goal.id} />
                  <GoalFields goal={goal} />
                </ActionForm>
              </Disclosure>
            </li>
          );
        })}
      </ul>
      <Disclosure label="Criar meta">
        <ActionForm action={createGoal} submitLabel="Criar meta" initialOperationId={randomUUID()}>
          <GoalFields />
          <MoneyField label="Quanto já tem guardado (opcional)" name="initial" />
        </ActionForm>
      </Disclosure>
    </Section>
  );
}
