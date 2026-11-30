import { ALERT_TYPES, HORIZONS, formatBRL } from "@aurevo/core";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ActionButton } from "@/components/action-button";
import { ActionForm } from "@/components/action-form";
import { CheckField, Field, MoneyField, SelectField } from "@/components/fields";
import { PageHeader } from "@/components/page-header";
import { asInput } from "@/lib/money-input-value";
import { loadMoney } from "@/lib/server/money";
import { saveSafetyMargin } from "../actions";
import { pageSession } from "../money-session";
import { MoneyTabs } from "../money-tabs";
import {
  addCategory,
  hideCategory,
  renameCategory,
  saveAlertSettings,
  saveBudget,
} from "../planning-actions";
import { Disclosure, ModalButton, Section, toOptions } from "../ui";
import { GoalsSection } from "./goals-section";

export const metadata: Metadata = { title: "Planejamento" };

type Money = Awaited<ReturnType<typeof loadMoney>>;

function BudgetsSection({ budgets, spent, categories }: Money) {
  return (
    <Section title="Orçamento do mês">
      <p className="mt-1 text-ink-muted">
        O que você espera gastar por categoria. O que ainda não foi gasto sai do dinheiro livre.
        Contas a pagar não entram aqui.
      </p>
      <ul className="divide-y divide-line">
        {budgets.map((budget) => {
          const used = spent.get(budget.category) ?? 0;
          const left = budget.monthlyCents - used;
          return (
            <li key={budget.category} className="py-2">
              <p className="font-semibold break-words">{budget.category}</p>
              <p className="text-[13px] text-ink-muted">
                Gasto {formatBRL(used)} de {formatBRL(budget.monthlyCents)} ·{" "}
                {left >= 0 ? `ainda previsto ${formatBRL(left)}` : `passou ${formatBRL(-left)}`}
              </p>
            </li>
          );
        })}
      </ul>
      <ModalButton label="Definir orçamento" variant="primary">
        <ActionForm action={saveBudget} submitLabel="Salvar orçamento" successMessage="Orçamento salvo.">
          <SelectField label="Categoria do orçamento" name="category" options={toOptions(categories.expense)} />
          <MoneyField label="Valor por mês (vazio para tirar)" name="amount" />
        </ActionForm>
      </ModalButton>
    </Section>
  );
}

function CategoriesSection({ categories }: Money) {
  const groups = [
    { kind: "expense" as const, title: "De gasto", list: categories.expense },
    { kind: "income" as const, title: "De receita", list: categories.income },
  ];
  return (
    <Section title="Categorias">
      {groups.map(({ kind, title, list }) => (
        <Disclosure key={kind} label={`${title} (${list.length})`}>
          <ul className="divide-y divide-line">
            {list.map((name) => (
              <li key={name} className="flex flex-wrap items-center gap-2 py-2">
                <p className="min-w-0 flex-1 font-semibold break-words">{name}</p>
                {name !== "Outros" && (
                  <>
                    <ActionButton
                      action={hideCategory.bind(null, kind, name)}
                      question={`Tirar "${name}" das opções? Os lançamentos antigos continuam com esse nome.`}
                      className="min-h-11 px-2 text-[13px] font-semibold text-ink-muted underline"
                    >
                      Tirar
                    </ActionButton>
                    <ModalButton label={`Renomear ${name}`}>
                      <ActionForm action={renameCategory} submitLabel="Renomear" successMessage="Categoria renomeada.">
                        <input type="hidden" name="kind" value={kind} />
                        <input type="hidden" name="from" value={name} />
                        <Field label="Novo nome" name="to" maxLength={40} defaultValue={name} required />
                      </ActionForm>
                    </ModalButton>
                  </>
                )}
              </li>
            ))}
          </ul>
          <ModalButton label={`Nova categoria ${title.toLowerCase()}`} variant="primary">
            <ActionForm action={addCategory} submitLabel="Criar categoria" successMessage="Categoria criada.">
              <input type="hidden" name="kind" value={kind} />
              <Field label="Nome da categoria" name="name" maxLength={40} required />
            </ActionForm>
          </ModalButton>
        </Disclosure>
      ))}
      <p className="mt-2 text-[13px] text-ink-muted">
        Renomear atualiza os lançamentos, as contas a pagar e o orçamento.
      </p>
    </Section>
  );
}

function SettingsSection({ fixedSafetyMarginCents, horizonChoice, muted }: Money) {
  return (
    <>
      <Section title="Cálculo do dinheiro livre">
        <ActionForm action={saveSafetyMargin} submitLabel="Salvar cálculo" successMessage="Cálculo salvo." className="mt-2 flex flex-col gap-3">
          <SelectField
            key={`horizon-${horizonChoice}`}
            label="Dinheiro livre: contar as contas"
            name="horizon"
            defaultValue={horizonChoice}
            options={Object.entries(HORIZONS).map(([value, label]) => ({ value, label }))}
          />
          <p className="text-[13px] text-ink-muted">
            “Até a próxima receita” usa as receitas esperadas que você anota no Resumo. Sem nenhuma,
            vale os próximos 30 dias.
          </p>
          <MoneyField
            key={`margin-${fixedSafetyMarginCents}`}
            label="Margem de segurança mínima (R$)"
            name="margin"
            defaultValue={asInput(fixedSafetyMarginCents)}
          />
          <p className="text-[13px] text-ink-muted">
            A margem usada é o maior valor entre este e 5% da sua renda média mensal.
          </p>
        </ActionForm>
      </Section>
      <div id="alertas">
        <Section title="Alertas">
          <ActionForm action={saveAlertSettings} submitLabel="Salvar alertas" successMessage="Alertas salvos." className="mt-2 flex flex-col gap-1">
            {Object.entries(ALERT_TYPES).map(([type, label]) => (
              <CheckField
                key={`${type}-${muted.includes(type)}`}
                label={label}
                name={type}
                defaultChecked={!muted.includes(type)}
              />
            ))}
            <p className="text-[13px] text-ink-muted">
              Aparecem no app. Ainda não há notificação no celular.
            </p>
          </ActionForm>
        </Section>
      </div>
    </>
  );
}

export default async function PlanningPage() {
  const session = await pageSession();
  if (!session) redirect("/dinheiro");
  const money = await loadMoney(session.supabase, session.userId);

  return (
    <>
      <PageHeader title="Dinheiro" />
      <MoneyTabs />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          <GoalsSection
            goals={money.goals}
            accounts={money.accounts}
            today={money.today}
            homes={money.homes}
          />
          <BudgetsSection {...money} />
        </div>
        <div className="flex flex-col gap-4">
          <CategoriesSection {...money} />
          <SettingsSection {...money} />
        </div>
      </div>
    </>
  );
}
