import type { Alert } from "@aurevo/core";
import { TriangleAlert } from "lucide-react";
import Link from "next/link";

/** RN-078: cada alerta diz o motivo. Âmbar, porque é aviso e não erro. */
function Items({ alerts }: { alerts: Alert[] }) {
  return (
    <ul className="flex flex-col gap-2">
      {alerts.map((alert) => (
        <li key={`${alert.type}-${alert.key}`} className="flex gap-2">
          <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
          <span className="break-words">{alert.message}</span>
        </li>
      ))}
    </ul>
  );
}

/** limit: quantos aparecem de cara; o resto fica atrás de "Mais N alertas". */
export function AlertList({ alerts, limit }: { alerts: Alert[]; limit?: number }) {
  if (alerts.length === 0) return null;
  const shown = limit && alerts.length > limit + 1 ? alerts.slice(0, limit) : alerts;
  const rest = alerts.slice(shown.length);
  return (
    <section aria-label="Alertas" className="rounded-xl bg-warning-soft p-4 text-warning">
      <Items alerts={shown} />
      {rest.length > 0 && (
        <details className="mt-2">
          <summary className="flex min-h-11 cursor-pointer items-center text-[0.8125rem] font-semibold underline">
            Mais {rest.length} {rest.length === 1 ? "alerta" : "alertas"}
          </summary>
          <Items alerts={rest} />
        </details>
      )}
      <Link
        href="/configuracoes/dinheiro#alertas"
        className="mt-1 inline-flex min-h-11 items-center text-[0.8125rem] font-semibold underline"
      >
        Escolher quais alertas aparecem
      </Link>
    </section>
  );
}
