import type { ReactNode } from "react";
import { Heading } from "./heading";
import { Label } from "./label";

/**
 * Capa de abertura (Treinos, Devocional, Atlas): faixa azul-marinha com título e uma palavra em
 * destaque amarelo. O conteúdo vai em `children` (botões, texto).
 */
export function Cover({
  label,
  title,
  accent,
  children,
}: {
  label?: string;
  title: string;
  accent?: string;
  children?: ReactNode;
}) {
  return (
    <section className="mb-4 overflow-hidden rounded-xl bg-gradient-to-br from-[#18283f] to-[#29497d] p-6 text-white sheet:p-[7%]">
      {label && <Label className="!text-[#ccd8e8]">{label}</Label>}
      <Heading level={1} accent={accent} className="max-w-[620px] [&_em]:!text-aura">
        {title}
      </Heading>
      {children}
    </section>
  );
}
