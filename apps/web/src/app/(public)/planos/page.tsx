import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Planos",
  description: "Os planos do Aurevo estão sendo definidos. Veja como será e crie sua conta para conhecer o aplicativo.",
  alternates: { canonical: "/planos" },
};

export default function PlansPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8">
      <h1 className="font-display text-[40px] leading-[44px] font-semibold text-balance sm:text-5xl">Planos</h1>
      <p className="mt-3 text-lg text-ink-muted text-pretty">
        Estamos definindo os planos do Aurevo. Esta página vai mostrar o que cada um inclui e quanto custa,
        com tudo explicado antes de você decidir qualquer coisa.
      </p>

      <section aria-labelledby="como-sera" className="card mt-6">
        <h2 id="como-sera" className="font-display text-2xl font-semibold">
          O que você vai encontrar aqui
        </h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-ink-muted">
          <li>O que cada plano inclui, lado a lado.</li>
          <li>Os valores e a forma de pagar.</li>
          <li>Como mudar de plano ou cancelar, sem burocracia.</li>
          <li>O que acontece com os seus dados em cada caso.</li>
        </ul>
      </section>

      <p className="sticky-note mt-6">
        <span className="block font-display text-xl font-semibold">Quer conhecer enquanto isso?</span>
        Crie sua conta e experimente as áreas do Aurevo.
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
  );
}
