import type { Alert } from "@aurevo/core";
import { TriangleAlert } from "lucide-react";
import Link from "next/link";

/** RN-078: cada alerta diz o motivo. Âmbar, porque é aviso e não erro. */
export function AlertList({ alerts }: { alerts: Alert[] }) {
  if (alerts.length === 0) return null;
  return (
    <section aria-label="Alertas" className="rounded-xl bg-warning-soft p-4 text-warning">
      <ul className="flex flex-col gap-2">
        {alerts.map((alert) => (
          <li key={`${alert.type}-${alert.key}`} className="flex gap-2">
            <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
            <span className="break-words">{alert.message}</span>
          </li>
        ))}
      </ul>
      <Link
        href="/configuracoes/dinheiro#alertas"
        className="mt-1 inline-flex min-h-11 items-center text-[0.8125rem] font-semibold underline"
      >
        Escolher quais alertas aparecem
      </Link>
    </section>
  );
}
