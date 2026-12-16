import type { ComponentProps, ReactNode } from "react";
import { Art } from "../art";
import type { ArtKey } from "@aurevo/core";

/**
 * Linha de lista do Journal: caixa ou botão à esquerda, ilustração, título com apoio e ações à direita.
 * Abaixo de 560px quebra em duas linhas para o texto nunca ficar espremido. Use dentro de <RowList>.
 */
export function Row({
  art,
  leading,
  title,
  meta,
  trailing,
  done = false,
  className = "",
  ...props
}: {
  art?: ArtKey | null;
  /** Caixa de marcar ou outro controle, antes da ilustração. */
  leading?: ReactNode;
  title: ReactNode;
  /** Horário, área, valor: texto menor sob o título. */
  meta?: ReactNode;
  trailing?: ReactNode;
  /** Feito: título riscado e apagado. */
  done?: boolean;
} & Omit<ComponentProps<"li">, "title">) {
  return (
    <li
      className={`flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line py-3 [overflow-wrap:anywhere] last:border-0 sheet:flex-nowrap${className ? ` ${className}` : ""}`}
      {...props}
    >
      {leading}
      {art !== undefined && <Art name={art} className="size-10 shrink-0 rounded-lg sheet:size-12" />}
      <div className="min-w-0 flex-1 basis-28">
        <p className={done ? "text-ink-muted line-through" : "text-ink"}>{title}</p>
        {meta && <p className="text-[0.8125rem] text-ink-muted">{meta}</p>}
      </div>
      {trailing && <div className="ml-auto flex shrink-0 items-center gap-1">{trailing}</div>}
    </li>
  );
}

export function RowList({ className = "", ...props }: ComponentProps<"ul">) {
  return <ul className={`m-0 list-none p-0${className ? ` ${className}` : ""}`} {...props} />;
}
