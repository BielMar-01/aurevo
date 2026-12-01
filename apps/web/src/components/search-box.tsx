"use client";

/** Um campo de busca compacto: o rótulo fica só para leitor de tela. */
export function SearchBox({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <input
      type="search"
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder ?? label}
      autoComplete="off"
      // Filtrar não é preencher um formulário: fechar um modal não pergunta nada.
      data-no-draft
      className="field w-full min-w-0"
    />
  );
}
