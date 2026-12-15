import { Label } from "@/components/ui/label";
import { Mark } from "@/components/ui/mark";
import { Subtitle } from "@/components/ui/subtitle";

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
      <h1 className="font-display text-[clamp(2rem,10vw,2.75rem)] leading-[1.1] font-semibold break-words">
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
        <Subtitle className="mt-1 !mb-0">
          {greeting(now)}
          {name ? `, ${name}` : ""}. {summary(pending)}
        </Subtitle>
      )}
    </header>
  );
}
