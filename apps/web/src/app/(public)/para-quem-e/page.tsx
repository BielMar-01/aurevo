import { Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AREAS, AUDIENCES } from "@/lib/marketing";

export const metadata: Metadata = {
  title: "Para quem é o Aurevo",
  description: "Para quem quer organizar o dia, ver o dinheiro com clareza, dividir a rotina com a família ou acompanhar treinos e hábitos com amigos.",
  alternates: { canonical: "/para-quem-e" },
};

export default function ForWhomPage() {
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8">
      <h1 className="font-display text-[40px] leading-[44px] font-semibold text-balance sm:text-5xl">Para quem é o Aurevo</h1>
      <p className="mt-3 max-w-2xl text-lg text-ink-muted text-pretty">
        Para quem quer menos confusão e mais clareza, sozinho ou com quem vive e treina por perto.
      </p>
      <div className="stagger mt-6 flex flex-col gap-4">
        {AUDIENCES.map((audience) => (
          <section key={audience.slug} id={audience.slug} aria-labelledby={`${audience.slug}-titulo`} className="card scroll-mt-4">
            <h2 id={`${audience.slug}-titulo`} className="font-display text-2xl font-semibold">
              {audience.name}
            </h2>
            <p className="mt-2 font-semibold">Você se reconhece se:</p>
            <ul className="mt-1 space-y-1">
              {audience.recognize.map((line) => (
                <li key={line} className="flex gap-2 text-ink-muted">
                  <Check aria-hidden className="mt-1 size-4 shrink-0 text-positive" />
                  {line}
                </li>
              ))}
            </ul>
            <p className="mt-3">{audience.helps}</p>
            <ul className="mt-2 flex flex-wrap gap-x-4">
              {audience.areas.map((slug) => {
                const area = AREAS.find((item) => item.slug === slug)!;
                return (
                  <li key={slug}>
                    <Link href={`/o-que-faz/${slug}`} className="flex min-h-11 items-center font-semibold text-brand underline">
                      {area.name}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      <div className="mt-8">
        <Link href="/cadastrar" className="button-primary">
          Criar conta
        </Link>
      </div>
    </div>
  );
}
