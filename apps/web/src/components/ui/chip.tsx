import type { ComponentProps } from "react";

/** Botão em pílula que liga e desliga (filtro, escolha). `pressed` vai para o leitor de tela. */
export function Chip({
  pressed,
  className = "",
  type = "button",
  ...props
}: { pressed: boolean } & Omit<ComponentProps<"button">, "aria-pressed">) {
  return <button type={type} aria-pressed={pressed} className={`chip${className ? ` ${className}` : ""}`} {...props} />;
}

export type BadgeTone = "neutral" | "info" | "couple" | "family";

const BADGE_TONE: Record<BadgeTone, string> = {
  neutral: "bg-surface-300 text-ink-muted",
  info: "bg-info-soft text-info",
  couple: "bg-space-couple-soft text-space-couple",
  family: "bg-space-family-soft text-space-family",
};

/** Selo curto, sem ação: "Só você", "Trabalho", o espaço de origem. Leve sempre uma palavra. */
export function Badge({ tone = "neutral", className = "", ...props }: { tone?: BadgeTone } & ComponentProps<"span">) {
  return <span className={`badge ${BADGE_TONE[tone]}${className ? ` ${className}` : ""}`} {...props} />;
}
