import type { ComponentProps, ElementType } from "react";

export type CardTone = "paper" | "deep";

type Props<T extends ElementType> = { as?: T; tone?: CardTone } & Omit<ComponentProps<T>, "as" | "tone">;

/** Cartão sobre a folha. `deep` é o azul-marinho do Dinheiro livre. */
export function Card<T extends ElementType = "section">({ as, tone = "paper", className = "", ...props }: Props<T>) {
  const Tag: ElementType = as ?? "section";
  return <Tag className={`${tone === "deep" ? "card-deep" : "card"}${className ? ` ${className}` : ""}`} {...props} />;
}
