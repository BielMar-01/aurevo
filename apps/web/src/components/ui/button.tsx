import type { ComponentProps } from "react";

export type ButtonVariant = "primary" | "ghost" | "aura";

const CLASSES: Record<ButtonVariant, string> = {
  /** Ação principal da tela: tinta escura (marca-texto no tema escuro). */
  primary: "button-primary",
  /** Ação secundária: borda fina sobre a folha. */
  ghost: "button-ghost",
  /** O que importa agora, como o lançar: marca-texto. */
  aura: "button-primary !bg-aura !text-on-aura",
};

/** As classes de um botão, para quem precisa de um link (`<Link>`) com a mesma cara. */
export const buttonClass = (variant: ButtonVariant = "primary", extra = "") =>
  `${CLASSES[variant]}${extra ? ` ${extra}` : ""}`;

/** Botão do design system. Nunca envia formulário sem querer: o tipo padrão é "button". */
export function Button({
  variant = "primary",
  className = "",
  type = "button",
  ...props
}: { variant?: ButtonVariant } & ComponentProps<"button">) {
  return <button type={type} className={buttonClass(variant, className)} {...props} />;
}
