import type { ReactNode } from "react";

const SIZE = {
  1: "text-[42px] leading-[46px] lg:text-5xl",
  2: "text-2xl leading-8",
  3: "text-xl leading-7",
} as const;

/**
 * Título em Newsreader. `accent` é a palavra em itálico azul no fim do título ("15 de" + "dezembro").
 * O nível muda o tamanho e a tag; a ordem dos níveis na página continua sendo de quem usa.
 */
export function Heading({
  level = 2,
  accent,
  className = "",
  children,
}: {
  level?: 1 | 2 | 3;
  accent?: string;
  className?: string;
  children: ReactNode;
}) {
  const Tag = `h${level}` as const;
  return (
    <Tag className={`font-display font-semibold ${SIZE[level]}${className ? ` ${className}` : ""}`}>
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
