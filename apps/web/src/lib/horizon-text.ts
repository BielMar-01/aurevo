import type { Horizon } from "@aurevo/core";
import { shortDay } from "./format-day";

/** RN-068: até quando o número do dinheiro livre conta as contas. */
export function horizonText(horizon: Horizon): string {
  const until = shortDay(horizon.until);
  if (horizon.kind === "income") return `Até ${until}, quando entra “${horizon.title}”`;
  if (horizon.kind === "days") return `Próximos 30 dias, até ${until}`;
  return `Até o fim do mês, ${until}`;
}
