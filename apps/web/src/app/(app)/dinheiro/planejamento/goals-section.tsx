import { formatBRL, goalPercent, goalReserveCents, isGoalLate, monthsToGoal } from "@aurevo/core";
import { ActionButton } from "@/components/action-button";
import { randomUUID } from "node:crypto";
import { ActionForm } from "@/components/action-form";
import { ConfirmDeleteButton } from "@/components/delete-button";
import { DetailRow, Facts } from "@/components/detail-row";
import { Field, MoneyField, SelectField } from "@/components/fields";
import { shortDay } from "@/lib/format-day";
import { HOME_LABEL, type Home } from "@/lib/server/couple";
import { asInput } from "@/lib/money-input-value";
import { jointGoal, type Account, type GoalRow } from "@/lib/server/money";
import {
  contributeGoal,
  createGoal,
  deleteGoal,
  setGoalShared,
  updateGoal,
  withdrawGoal,
} from "../planning-actions";
import { ModalButton, Section } from "../ui";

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
        label={goal?.shared ? "Seu aporte por mês (R$)" : "Aporte por mês (R$)"}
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
  homes,
}: {
  goals: GoalRow[];
  accounts: Account[];
  today: string;
  homes: Home[];
}) {
  const targets = homes.filter((h) => h.hasOthers);
  const active = accounts.filter((a) => !a.archived);
  const sources = active.filter((a) => a.kind === "checking" || a.kind === "wallet");
  const savings = active.filter((a) => a.kind === "savings");
  const options = (list: Account[]) => list.map((a) => ({ value: a.id, label: a.name }));

  return (
    <Section title="Metas">
      {goals.length === 0 && <p className="mt-2 text-ink-muted">Nenhuma meta ainda.</p>}
      <ul className="divide-y divide-line">
        {goals.map((goal) => {
          const joint = jointGoal(goal);
          const months = monthsToGoal(joint);
          const available = goal.shared ? goal.shared.mySavedCents : goal.savedCents;
          const reserve = goalReserveCents(goal);
          const percent = goalPercent(goal);
          return (
            <li key={goal.id} className="py-3">
              <DetailRow
                title={goal.name}
                summary={
                  <span className="block w-full">
                    <span className="block font-semibold break-words">{goal.name}</span>
                    <span
                      role="progressbar"
                      aria-label={`Progresso de ${goal.name}`}
                      aria-valuenow={percent}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      className="mt-1 block h-2 overflow-hidden rounded-full bg-surface-300"
                    >
                      <span className="bar-x block h-full bg-brand" style={{ width: `${percent}%` }} />
                    </span>
                    <span className="mt-1 block text-ink-muted">
                      {formatBRL(goal.savedCents)} de {formatBRL(goal.targetCents)} ({percent}%)
                      {months === 0
                        ? " · meta alcançada"
                        : months !== null && ` · ${months} ${months === 1 ? "mês" : "meses"} no ritmo planejado`}
                      {goal.deadline && ` · prazo ${shortDay(goal.deadline)} de ${goal.deadline.slice(0, 4)}`}
                    </span>
                    {goal.shared && (
                      <span className="block text-[0.8125rem] text-ink-muted">
                        Meta {goal.shared.space === "couple" ? "do casal" : "da família"} · você guardou{" "}
                        {formatBRL(goal.shared.mySavedCents)} · plano {goal.shared.space === "couple" ? "dos dois" : "de todos"}:{" "}
                        {formatBRL(goal.shared.plannedCents)} por mês, o seu {formatBRL(goal.monthlyCents)}.
                      </span>
                    )}
                    {reserve > 0 && (
                      <span className="block text-[0.8125rem] text-ink-muted">
                        Reservado no dinheiro livre neste mês: {formatBRL(reserve)}.
                      </span>
                    )}
                    {isGoalLate(joint, today) && (
                      <span className="mt-1 block rounded-md bg-warning-soft px-3 py-1 text-warning">
                        No ritmo atual, não fecha no prazo.
                      </span>
                    )}
                  </span>
                }
              >
                <Facts
                  items={[
                    ["Guardado", formatBRL(goal.savedCents)],
                    ["Objetivo", formatBRL(goal.targetCents)],
                    ["Falta", formatBRL(Math.max(0, goal.targetCents - goal.savedCents))],
                    ["Seu aporte por mês", formatBRL(goal.monthlyCents)],
                    ["Prazo", goal.deadline && `${shortDay(goal.deadline)} de ${goal.deadline.slice(0, 4)}`],
                  ]}
                />
                {available > 0 && savings.length > 0 && sources.length > 0 && (
                  <ModalButton label={`Retirar de ${goal.name}`} variant="ghost">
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
                    <p className="text-[0.8125rem] text-ink-muted">
                      É uma transferência de volta; o guardado nesta meta diminui.
                    </p>
                  </ActionForm>
                </ModalButton>
                )}
                <ModalButton label={`Editar meta ${goal.name}`} variant="ghost">
                  <ActionForm action={updateGoal} submitLabel="Salvar meta" successMessage="Meta atualizada.">
                    <input type="hidden" name="goal" value={goal.id} />
                    {goal.shared && <input type="hidden" name="shared" value="1" />}
                    <GoalFields goal={goal} />
                  </ActionForm>
                </ModalButton>
                {goal.shared?.mine && (
                  <div className="flex flex-wrap items-center gap-2">
                    <ActionButton
                      action={setGoalShared.bind(null, goal.id, false, goal.shared.space)}
                      question={`Deixar a meta "${goal.name}" só sua? Ninguém mais vai vê-la.`}
                      className="button-ghost"
                    >
                      Deixar só minha
                    </ActionButton>
                  </div>
                )}
                {!goal.shared && targets.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    {targets.map((home) => (
                      <ActionButton
                        key={home.kind}
                        action={setGoalShared.bind(null, goal.id, true, home.kind)}
                        question={`Compartilhar a meta "${goal.name}" com ${HOME_LABEL[home.kind]}? O valor, o total guardado e os aportes planejados ficam visíveis para ${home.seenBy}.`}
                        className="button-ghost"
                      >
                        Compartilhar com {HOME_LABEL[home.kind]}
                      </ActionButton>
                    ))}
                  </div>
                )}
                {(!goal.shared || goal.shared.canDelete) && (
                  <ConfirmDeleteButton
                    action={deleteGoal.bind(null, goal.id)}
                    label={`Excluir meta: ${goal.name}`}
                    question={`Excluir a meta "${goal.name}"? O dinheiro já guardado continua na poupança.`}
                    text="Excluir meta"
                  />
                )}
              </DetailRow>
              <ModalButton label={`Guardar em ${goal.name}`} variant="ghost">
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
                    <p className="text-[0.8125rem] text-ink-muted">
                      É registrado como transferência. Para desfazer, desfaça a transferência.
                    </p>
                  </ActionForm>
                )}
              </ModalButton>
            </li>
          );
        })}
      </ul>
      <ModalButton label="Criar meta" title="Nova meta de dinheiro" variant="primary">
        <ActionForm
          action={createGoal}
          submitLabel="Criar meta"
          successMessage="Meta criada."
          initialOperationId={randomUUID()}
        >
          <GoalFields />
          <MoneyField label="Quanto já tem guardado (opcional)" name="initial" />
        </ActionForm>
      </ModalButton>
    </Section>
  );
}
