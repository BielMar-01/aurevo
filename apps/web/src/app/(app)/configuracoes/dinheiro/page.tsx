import { ALERT_TYPES, HORIZONS } from "@aurevo/core";
import type { Metadata } from "next";
import { ActionButton } from "@/components/action-button";
import { ActionForm } from "@/components/action-form";
import { CheckField, Field, MoneyField, SelectField } from "@/components/fields";
import { asInput } from "@/lib/money-input-value";
import { loadMoneyCached } from "@/lib/server/money";
import { saveSafetyMargin } from "../../dinheiro/actions";
import {
  addCategory,
  hideCategory,
  renameCategory,
  saveAlertSettings,
} from "../../dinheiro/planning-actions";
import { Disclosure, ModalButton, Section } from "../../dinheiro/ui";
import { Demo, SettingsPage, settingsSession } from "../parts";

export const metadata: Metadata = { title: "Ajustes do Dinheiro" };

type Money = Awaited<ReturnType<typeof loadMoneyCached>>;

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
                      className="min-h-11 px-2 text-[0.8125rem] font-semibold text-ink-muted underline"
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
      <p className="mt-2 text-[0.8125rem] text-ink-muted">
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
          <p className="text-[0.8125rem] text-ink-muted">
            “Até a próxima receita” usa as receitas esperadas que você anota no Resumo. Sem nenhuma,
            vale os próximos 30 dias.
          </p>
          <MoneyField
            key={`margin-${fixedSafetyMarginCents}`}
            label="Margem de segurança mínima (R$)"
            name="margin"
            defaultValue={asInput(fixedSafetyMarginCents)}
          />
          <p className="text-[0.8125rem] text-ink-muted">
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
            <p className="text-[0.8125rem] text-ink-muted">
              Aparecem no app. Os lembretes com o app fechado ficam em Avisos.
            </p>
          </ActionForm>
        </Section>
      </div>
    </>
  );
}

export default async function MoneySettingsPage() {
  const session = await settingsSession();
  if (!session) return <Demo title="Dinheiro" />;
  const money = await loadMoneyCached(session.supabase, session.userId);
  return (
    <SettingsPage title="Dinheiro">
      <SettingsSection {...money} />
      <CategoriesSection {...money} />
    </SettingsPage>
  );
}
