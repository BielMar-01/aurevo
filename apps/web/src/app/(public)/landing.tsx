import { Heading } from "@/components/ui";
import { ArrowRight, CalendarDays, Dumbbell, ListTodo, Lock, Target, UserRoundPlus, Users, UsersRound, Wallet, WifiOff } from "lucide-react";
import Link from "next/link";
import { PhoneShot } from "@/components/phone-shot";
import { AREAS, AUDIENCES, SHOTS } from "@/lib/marketing";
import { SITE } from "@/lib/site";

const ICONS = {
  tarefas: ListTodo,
  habitos: Target,
  dinheiro: Wallet,
  treinos: Dumbbell,
  agenda: CalendarDays,
  "casal-e-familia": Users,
  grupos: UsersRound,
} as const;

const PROMISES = [
  { icon: Lock, title: "Seu, até você decidir", text: "Tudo começa só seu. Compartilhar é uma escolha, item por item." },
  { icon: WifiOff, title: "Funciona sem internet", text: "Tarefas, listas, hábitos e treinos abrem e salvam sem sinal, e se atualizam depois." },
  { icon: UserRoundPlus, title: "Comece em um minuto", text: "Crie a conta, escolha o que quer acompanhar e pronto." },
] as const;

/** O que os buscadores leem para entender a página. */
const structuredData = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: SITE.name,
  url: SITE.url,
  description: SITE.description,
  inLanguage: "pt-BR",
  applicationCategory: "LifestyleApplication",
  operatingSystem: "Qualquer navegador moderno, no computador ou no celular",
  image: `${SITE.url}/og-aurevo.png`,
};

export function Landing() {
  return (
    <>
      <script
        type="application/ld+json"
        // Escapa o "<" para nada fechar a etiqueta antes da hora.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }}
      />
      <section className="mx-auto grid w-full max-w-5xl items-center gap-10 px-4 py-10 lg:grid-cols-[1.1fr_0.9fr] lg:py-16">
        <div className="stagger">
          <h1 className="font-display text-[44px] leading-[48px] font-semibold text-balance sm:text-6xl sm:leading-[64px]">
            Sua vida com <em className="font-normal text-brand">mais clareza.</em>
          </h1>
          <p className="mt-4 max-w-xl text-lg text-ink-muted text-pretty">
            Tarefas, hábitos, dinheiro, treinos e agenda num só lugar, para você e para quem vive com você.
            Abre rápido, funciona sem internet e fica na tela inicial do celular.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/cadastrar" className="button-primary">
              Criar conta
            </Link>
            <Link href="/o-que-faz" className="button-ghost">
              Ver o que faz
            </Link>
          </div>
        </div>
        <div className="page-in [animation-delay:200ms]">
          <PhoneShot shot={SHOTS.hoje!} priority />
        </div>
      </section>

      <section aria-labelledby="tudo" className="mx-auto w-full max-w-5xl px-4 py-10">
        <h2 id="tudo" className="font-display text-3xl font-semibold">
          Tudo o que você acompanha
        </h2>
        <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {AREAS.map((area) => {
            const Icon = ICONS[area.slug as keyof typeof ICONS];
            return (
              <li key={area.slug} className="reveal">
                <Link href={`/o-que-faz/${area.slug}`} className="card card-lift block h-full">
                  <Icon aria-hidden className="size-7 text-brand" strokeWidth={1.75} />
                  <h3 className="mt-2 font-display text-xl font-semibold">{area.name}</h3>
                  <p className="mt-1 text-ink-muted">{area.short}</p>
                  <span className="mt-2 inline-flex items-center gap-1 font-semibold text-brand">
                    Saiba mais <ArrowRight aria-hidden className="size-4" />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="para-quem" className="mx-auto w-full max-w-5xl px-4 py-10">
        <h2 id="para-quem" className="font-display text-3xl font-semibold">
          Para quem é
        </h2>
        <ul className="mt-4 flex flex-wrap gap-2">
          {AUDIENCES.map((audience) => (
            <li key={audience.slug}>
              <Link href={`/para-quem-e#${audience.slug}`} className="sticky-note !rotate-0 inline-block !p-3 font-semibold !shadow-sm">
                {audience.name}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="cuidado" className="mx-auto w-full max-w-5xl px-4 py-10">
        <h2 id="cuidado" className="font-display text-3xl font-semibold">
          Feito com cuidado
        </h2>
        <ul className="mt-5 grid gap-4 sm:grid-cols-3">
          {PROMISES.map(({ icon: Icon, title, text }) => (
            <li key={title} className="sticky-note reveal flex gap-3">
              <Icon aria-hidden className="mt-1 size-6 shrink-0" strokeWidth={1.75} />
              <div>
                <Heading level={3}>{title}</Heading>
                <p>{text}</p>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-4 max-w-2xl text-ink-muted">
          Você leva seus dados quando quiser, em arquivo, e pode excluir a conta a qualquer momento.
        </p>
        <div className="mt-8 text-center">
          <Link href="/cadastrar" className="button-primary">
            Criar minha conta
          </Link>
        </div>
      </section>
    </>
  );
}
