"use client";

import { suggestCategory, type CategoryHint } from "@aurevo/core";
import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { CheckField, Field, MoneyField, SelectField } from "@/components/fields";
import { createEntry } from "../dinheiro/actions";

const TYPES = [
  { value: "expense", label: "Gasto" },
  { value: "income", label: "Receita" },
  { value: "transfer", label: "Transferência" },
] as const;

type Type = (typeof TYPES)[number]["value"];

interface Props {
  accounts: { id: string; name: string; card: boolean }[];
  categories: { expense: string[]; income: string[] };
  hints?: CategoryHint[];
  /** Para lembrar a última conta usada neste aparelho. */
  userId: string;
  today: string;
  initialType?: Type;
  initialAccount?: string;
  /** Preenchido quando há com quem fazer o acerto do casal. */
  partnerName?: string;
  onSaved?: () => void;
}

const lastAccountKey = (userId: string) => `aurevo-ultima-conta:${userId}`;

function lastAccount(userId: string): string | null {
  try {
    return localStorage.getItem(lastAccountKey(userId));
  } catch {
    return null;
  }
}

function rememberAccount(userId: string, account: string) {
  try {
    localStorage.setItem(lastAccountKey(userId), account);
  } catch {
    // Sem armazenamento, o lançamento só abre na primeira conta.
  }
}

const INSTALLMENTS = Array.from({ length: 24 }, (_, i) => ({
  value: String(i + 1),
  label: i === 0 ? "À vista" : `${i + 1}x`,
}));

export function EntryForm({
  accounts,
  categories: all,
  hints = [],
  userId,
  today,
  initialType = "expense",
  initialAccount,
  partnerName,
  onSaved,
}: Props) {
  const [type, setType] = useState<Type>(initialType);
  const [operationId] = useState(() => crypto.randomUUID());
  // A conta pedida por quem abriu; sem pedido, a última usada. O formulário só existe no navegador.
  const [account, setAccount] = useState(() => {
    const wanted = initialAccount ?? lastAccount(userId);
    return accounts.find((a) => a.id === wanted)?.id ?? accounts[0]?.id ?? "";
  });
  const [description, setDescription] = useState("");
  /** null: a pessoa ainda não escolheu, então vale a sugestão. */
  const [picked, setPicked] = useState<string | null>(null);
  const [installments, setInstallments] = useState("1");
  const onCard = type === "expense" && Boolean(accounts.find((a) => a.id === account)?.card);
  const split = onCard && installments !== "1";
  const options = accounts.map((a) => ({ value: a.id, label: a.name }));
  const available = TYPES.filter((t) => t.value !== "transfer" || accounts.length > 1);
  const categories = type === "income" ? all.income : all.expense;
  const suggested =
    type === "transfer" ? null : suggestCategory(hints, type, description, categories);
  const category = picked ?? suggested ?? "";
  const changeType = (next: Type) => {
    setType(next);
    // As categorias de gasto e de receita são diferentes.
    setPicked(null);
  };

  return (
    <div>
      <fieldset data-no-draft className="mb-4 flex gap-1 rounded-full bg-surface-300 p-1">
        <legend className="sr-only">Tipo de lançamento</legend>
        {available.map((t) => (
          <label
            key={t.value}
            className="flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-full px-2 font-semibold text-ink-muted has-checked:bg-surface-200 has-checked:text-ink has-checked:shadow-sm has-focus-visible:outline-3 has-focus-visible:outline-brand"
          >
            <input
              type="radio"
              className="sr-only"
              name="entry-type"
              checked={type === t.value}
              onChange={() => changeType(t.value)}
            />
            {t.label}
          </label>
        ))}
      </fieldset>
      <ActionForm
        action={async (form) => {
          const result = await createEntry(form);
          if (!result.error) {
            rememberAccount(userId, account);
            setInstallments("1");
            onSaved?.();
          }
          return result;
        }}
        submitLabel="Registrar"
        successMessage="Lançamento registrado."
        initialOperationId={operationId}
      >
        <input type="hidden" name="type" value={type} />
        {/* As contas chegam um instante depois de o modal abrir: o cursor vem para o valor aqui. */}
        <MoneyField label="Valor (R$)" name="amount" required autoFocus />
        <SelectField
          label={type === "transfer" ? "De" : "Conta ou cartão"}
          name="account"
          options={options}
          value={account}
          onChange={(e) => setAccount(e.target.value)}
        />
        {onCard && (
          <>
            <SelectField
              label="Parcelas"
              name="installments"
              options={INSTALLMENTS}
              value={installments}
              onChange={(e) => setInstallments(e.target.value)}
            />
            {split && (
              <p className="text-[0.8125rem] text-ink-muted">
                O valor acima é o total. Cada parcela pesa no dinheiro livre no mês dela.
              </p>
            )}
          </>
        )}
        {type === "transfer" ? (
          <>
            <SelectField label="Para" name="to" options={options} defaultValue={accounts[1]?.id} />
            <p className="text-[0.8125rem] text-ink-muted">
              Para pagar a fatura, transfira da sua conta para o cartão.
            </p>
          </>
        ) : (
          <>
            <Field
              label="Descrição (opcional)"
              name="description"
              maxLength={200}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <SelectField
              label="Categoria"
              name="category"
              required
              value={category}
              onChange={(e) => setPicked(e.target.value)}
              options={[
                { value: "", label: "Escolha…" },
                ...categories.map((value) => ({ value, label: value })),
              ]}
            />
            <p role="status" className="text-[0.8125rem] text-ink-muted empty:hidden">
              {picked === null && suggested && "Categoria sugerida pelo que você já lançou."}
            </p>
          </>
        )}
        <Field label="Data" name="day" type="date" defaultValue={today} max={today} required />
        {type === "expense" && partnerName && (
          <div>
            <CheckField label="Despesa do casal" name="couple" />
            <p className="text-[0.8125rem] text-ink-muted">
              Entra no acerto. {partnerName} vê valor, data, categoria e descrição, nunca a sua conta.
            </p>
          </div>
        )}
        {type === "expense" && !split && (
          <details>
            <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-brand">
              Dividir com alguém
            </summary>
            <div className="mt-2 flex flex-col gap-3">
              <Field label="Com quem" name="debtor" maxLength={80} />
              <MoneyField label="Parte dessa pessoa (R$)" name="other" />
              <p className="text-[0.8125rem] text-ink-muted">
                O valor todo sai da sua conta. A parte dela fica em “Quem me deve” até você receber.
              </p>
            </div>
          </details>
        )}
      </ActionForm>
    </div>
  );
}
