import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PhoneShot } from "@/components/phone-shot";
import { AREAS, AUDIENCES, areaBySlug, SHOTS } from "@/lib/marketing";

export function generateStaticParams() {
  return AREAS.map((area) => ({ area: area.slug }));
}
// Só as áreas conhecidas existem; qualquer outro endereço é "não encontrado".
export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ area: string }> }): Promise<Metadata> {
  const area = areaBySlug((await params).area);
  if (!area) return {};
  return {
    title: area.name,
    description: area.intro,
    alternates: { canonical: `/o-que-faz/${area.slug}` },
    openGraph: { title: `${area.name} · Aurevo`, description: area.intro, url: `/o-que-faz/${area.slug}` },
  };
}

export default async function AreaPage({ params }: { params: Promise<{ area: string }> }) {
  const area = areaBySlug((await params).area);
  if (!area) notFound();
  const others = AREAS.filter((other) => other.slug !== area.slug);
  const audiences = AUDIENCES.filter((audience) => area.audiences.includes(audience.slug));

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8">
      <Link href="/o-que-faz" className="mb-3 inline-flex min-h-11 items-center gap-1 font-semibold text-brand">
        <ChevronLeft aria-hidden className="size-5" />O que o Aurevo faz
      </Link>
      <div className="grid items-start gap-8 lg:grid-cols-[1fr_17.5rem]">
        <div>
          <p className="font-semibold text-brand">{area.name}</p>
          <h1 className="font-display text-[38px] leading-[42px] font-semibold text-balance sm:text-5xl sm:leading-[52px]">{area.headline}</h1>
          <p className="mt-3 text-lg text-ink-muted text-pretty">{area.intro}</p>
          <ul className="stagger mt-6 grid gap-3">
            {area.points.map((point) => (
              <li key={point.title} className="card">
                <h2 className="font-display text-xl font-semibold">{point.title}</h2>
                <p className="mt-1 text-ink-muted">{point.text}</p>
              </li>
            ))}
          </ul>
        </div>
        {SHOTS[area.slug] && (
          <div className="lg:sticky lg:top-4">
            <PhoneShot shot={SHOTS[area.slug]!} priority />
          </div>
        )}
      </div>

      <p className="sticky-note mt-6">
        <span className="block font-display text-xl font-semibold">Na prática</span>
        {area.scene}
      </p>

      {audiences.length > 0 && (
        <section aria-labelledby="quem" className="mt-8">
          <h2 id="quem" className="font-display text-2xl font-semibold">
            Faz sentido para
          </h2>
          <ul className="mt-2 flex flex-wrap gap-x-4">
            {audiences.map((audience) => (
              <li key={audience.slug}>
                <Link href={`/para-quem-e#${audience.slug}`} className="flex min-h-11 items-center font-semibold text-brand underline">
                  {audience.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/cadastrar" className="button-primary">
          Criar conta
        </Link>
        <Link href="/entrar" className="button-ghost">
          Já tenho conta
        </Link>
      </div>

      <nav aria-label="Outras áreas" className="mt-10 border-t border-line pt-4">
        <p className="font-semibold">Outras áreas</p>
        <ul className="mt-1 flex flex-wrap gap-x-4">
          {others.map((other) => (
            <li key={other.slug}>
              <Link href={`/o-que-faz/${other.slug}`} className="flex min-h-11 items-center text-ink-muted underline">
                {other.name}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
