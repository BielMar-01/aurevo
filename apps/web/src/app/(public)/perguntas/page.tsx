import type { Metadata } from "next";
import Link from "next/link";
import { FAQ } from "@/lib/marketing";

export const metadata: Metadata = {
  title: "Perguntas frequentes",
  description: "Respostas simples sobre como o Aurevo funciona, privacidade, uso em família e sem internet.",
  alternates: { canonical: "/perguntas" },
};

/** O que os buscadores leem para mostrar as respostas direto na pesquisa. */
const structuredData = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ.map((item) => ({
    "@type": "Question",
    name: item.question,
    acceptedAnswer: { "@type": "Answer", text: item.answer },
  })),
};

export default function FaqPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }}
      />
      <h1 className="font-display text-[40px] leading-[44px] font-semibold text-balance sm:text-5xl">Perguntas frequentes</h1>
      <p className="mt-3 text-lg text-ink-muted text-pretty">As dúvidas mais comuns, em poucas palavras.</p>
      <div className="stagger mt-6 flex flex-col gap-3">
        {FAQ.map((item) => (
          <details key={item.question} className="card group">
            <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 font-display text-xl font-semibold">
              {item.question}
              <span aria-hidden className="text-brand transition-transform group-open:rotate-45">+</span>
            </summary>
            <p className="mt-2 text-ink-muted">{item.answer}</p>
          </details>
        ))}
      </div>
      <div className="mt-8 flex flex-wrap gap-3">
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
