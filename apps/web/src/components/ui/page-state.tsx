import type { ReactNode } from "react";
import { ScreenSkeleton } from "../skeleton";

export type PageStateKind = "empty" | "error" | "loading" | "offline";

const BOX = {
  empty: "card text-ink-muted",
  error: "card flex flex-col items-start gap-4 border-negative",
  offline: "note",
} as const;

/**
 * Os quatro estados de uma tela, num lugar só (Aurevo-Lab: Vazio, Erro, Carregando, Offline).
 * `empty` explica o que fazer; `error` avisa com role="alert" e pode trazer a ação "Tentar de novo";
 * `offline` é o bilhete de "sem conexão" (os dados mostrados são os do aparelho); `loading` é o esqueleto.
 */
export function PageState({
  kind,
  children,
  action,
}: {
  kind: PageStateKind;
  children?: ReactNode;
  /** Botão ou link da saída (só faz sentido em `error` e `empty`). */
  action?: ReactNode;
}) {
  if (kind === "loading") return <ScreenSkeleton />;
  return (
    <div role={kind === "error" ? "alert" : kind === "offline" ? "status" : undefined} className={BOX[kind]}>
      <p>{children}</p>
      {action}
    </div>
  );
}
