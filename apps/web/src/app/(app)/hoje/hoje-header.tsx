import { Search } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Mark } from "@/components/ui/mark";

const part = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("pt-BR", { ...options, timeZone: "America/Sao_Paulo" });
const weekday = part({ weekday: "long" });
const day = part({ day: "numeric" });
const month = part({ month: "long" });

function greeting(now: Date) {
  const hour = Number(part({ hour: "numeric", hourCycle: "h23" }).format(now).slice(0, 2));
  return hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";
}

/** O que falta, com o número no marca-texto. */
function summary(pending: number) {
  if (pending === 0) return "Tudo em dia por hoje.";
  if (pending === 1) return <>Uma coisa para hoje.</>;
  return (
    <>
      <Mark>{pending} coisas</Mark> para hoje.
    </>
  );
}

interface Props {
  /** A data só aparece no aparelho: a tela guardada para uso sem rede pode ser de outro dia. */
  shown: boolean;
  name?: string;
  pending: number | null;
}

/** A página do dia, como numa agenda. */
export function HojeHeader({ shown, name, pending }: Props) {
  const now = new Date();
  return (
    <header className="mb-5">
      {/* Navegação completa: a busca também abre sem rede. */}
      <a
        href="/busca"
        aria-label="Buscar"
        className="float-right mt-1 flex size-11 items-center justify-center rounded-full border border-line-strong bg-surface-200"
      >
        <Search aria-hidden className="size-5" />
      </a>
      <h1 className="font-display text-[44px] leading-[48px] font-semibold">
        <span className="sr-only">Hoje{shown && ", "}</span>
        {shown ? (
          <>
            <Label aria-hidden className="!leading-5 font-sans">
              {weekday.format(now)}
            </Label>
            {day.format(now)} de <em className="font-medium text-brand">{month.format(now)}</em>
          </>
        ) : (
          <span aria-hidden>Hoje</span>
        )}
      </h1>
      {shown && pending !== null && (
        <p className="mt-1 font-display text-lg text-ink-muted italic">
          {greeting(now)}
          {name ? `, ${name}` : ""}. {summary(pending)}
        </p>
      )}
    </header>
  );
}
