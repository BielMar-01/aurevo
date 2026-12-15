import type { ReactNode } from "react";

const SIZE = {
  1: "text-[clamp(1.875rem,10vw,2.625rem)] leading-[1.1] break-words lg:text-5xl",
  2: "text-2xl leading-8",
  3: "text-xl leading-7",
} as const;

/**
 * Título em Georgia (fonte de títulos do Lab). `level` escolhe o tamanho e, se `as` não vier, a tag. `as` separa as duas
 * coisas: um cartão de login pode ter um h1 no tamanho 2. `id` serve de âncora (`#convidar`).
 * `accent` é a palavra em itálico azul no fim do título ("15 de" + "dezembro").
 * A ordem dos níveis na página continua sendo de quem usa.
 */
export function Heading({
  level = 2,
  as,
  id,
  accent,
  className = "",
  children,
}: {
  level?: 1 | 2 | 3;
  as?: "h1" | "h2" | "h3";
  id?: string;
  accent?: string;
  className?: string;
  children: ReactNode;
}) {
  const Tag = as ?? (`h${level}` as const);
  return (
    <Tag id={id} className={`font-display font-semibold ${SIZE[level]}${className ? ` ${className}` : ""}`}>
      {children}
      {accent && (
        <>
          {" "}
          <em className="font-medium text-brand">{accent}</em>
        </>
      )}
    </Tag>
  );
}
