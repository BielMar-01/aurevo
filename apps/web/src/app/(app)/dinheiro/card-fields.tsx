import { Field, MoneyField } from "@/components/fields";
import { asInput } from "@/lib/money-input-value";

interface Props {
  closingDay?: number | null;
  dueDay?: number | null;
  limitCents?: number | null;
}

/** Tudo opcional: sem o fechamento, a Aurevo não separa as faturas. */
export function CardFields({ closingDay, dueDay, limitCents }: Props) {
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <Field
          label="Dia que fecha"
          name="closingDay"
          type="number"
          min={1}
          max={28}
          defaultValue={closingDay ?? ""}
        />
        <Field
          label="Dia que vence"
          name="dueDay"
          type="number"
          min={1}
          max={31}
          defaultValue={dueDay ?? ""}
        />
      </div>
      <MoneyField
        label="Limite (opcional)"
        name="limit"
        defaultValue={limitCents ? asInput(limitCents) : ""}
      />
    </>
  );
}
