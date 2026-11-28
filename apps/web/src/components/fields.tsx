import { useId } from "react";

/** Campos com rótulo, usados nos formulários de dinheiro. */
export function Field({ label, ...input }: { label: string } & React.ComponentProps<"input">) {
  return (
    <label className="flex flex-col gap-1 font-semibold">
      {label}
      <input className="field font-normal" {...input} />
    </label>
  );
}

export function MoneyField({ label, ...input }: { label: string } & React.ComponentProps<"input">) {
  return (
    <Field
      label={label}
      // Teclado numérico no celular.
      inputMode="decimal"
      placeholder="0,00"
      autoComplete="off"
      {...input}
    />
  );
}

export function CheckField({ label, ...input }: { label: string } & React.ComponentProps<"input">) {
  return (
    <label className="flex min-h-11 items-center gap-3 font-semibold">
      <input type="checkbox" className="size-5 accent-brand" {...input} />
      {label}
    </label>
  );
}

export function SelectField({
  label,
  options,
  ...select
}: { label: string; options: { value: string; label: string }[] } & React.ComponentProps<"select">) {
  const id = useId();
  return (
    // Rótulo separado do campo, para as opções não entrarem no nome lido em voz alta.
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      <select id={id} className="field" {...select}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
