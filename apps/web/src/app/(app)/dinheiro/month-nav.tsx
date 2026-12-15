import { startOfMonth } from "@aurevo/core";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { Heading } from "@/components/ui";

export const monthName = (month: string) =>
  new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${month}T12:00:00Z`),
  );

export const shiftMonth = (month: string, by: number) => startOfMonth(month, -by);

export function MonthNav({
  month,
  path,
  keep = {},
}: {
  month: string;
  path: string;
  /** Filtros que continuam ao mudar de mês. */
  keep?: Partial<Record<string, string>>;
}) {
  const link = (by: number, label: string, Icon: typeof ChevronLeft) => (
    <Link
      href={`${path}?${new URLSearchParams({ mes: shiftMonth(month, by).slice(0, 7), ...(Object.fromEntries(Object.entries(keep).filter(([, value]) => value !== undefined)) as Record<string, string>) })}`}
      aria-label={label}
      className="flex size-11 items-center justify-center rounded-full border border-line-strong"
    >
      <Icon aria-hidden className="size-5" />
    </Link>
  );
  return (
    <div className="flex items-center justify-between gap-3">
      {link(-1, "Mês anterior", ChevronLeft)}
      <Heading level={2} className="first-letter:uppercase">{monthName(month)}</Heading>
      {link(1, "Mês seguinte", ChevronRight)}
    </div>
  );
}
