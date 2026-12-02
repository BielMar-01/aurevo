import Link from "next/link";
import { Logo } from "@/components/logo";
import { NAV } from "@/lib/marketing";
import { SITE } from "@/lib/site";

/** A moldura das páginas de apresentação: cabeçalho, conteúdo e rodapé iguais em todas. */
export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3">
        <Link href="/" aria-label="Aurevo, página inicial" className="flex min-h-11 items-center">
          <Logo />
        </Link>
        <nav aria-label="Entrada" className="flex items-center gap-2">
          <Link href="/entrar" className="flex min-h-11 items-center px-3 font-semibold text-brand">
            Entrar
          </Link>
          <Link href="/cadastrar" className="button-primary !min-h-11 !px-4 !text-base">
            Criar conta
          </Link>
        </nav>
        <nav aria-label="Páginas do Aurevo" className="flex w-full flex-wrap gap-x-1 sm:w-auto sm:order-last sm:basis-full">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className="flex min-h-11 items-center px-3 font-semibold text-ink-muted hover:text-ink">
              {item.label}
            </Link>
          ))}
        </nav>
      </header>
      <main>{children}</main>
      <footer className="mx-auto mt-10 w-full max-w-5xl border-t border-line px-4 py-6 text-ink-muted">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <p>
            <strong className="font-display text-lg text-ink">Aurevo</strong>
            <span className="block">{SITE.tagline}</span>
          </p>
          <nav aria-label="Rodapé" className="flex flex-wrap gap-x-4">
            {NAV.map((item) => (
              <Link key={item.href} href={item.href} className="flex min-h-11 items-center underline">
                {item.label}
              </Link>
            ))}
            <Link href="/entrar" className="flex min-h-11 items-center underline">
              Entrar
            </Link>
            <Link href="/cadastrar" className="flex min-h-11 items-center underline">
              Criar conta
            </Link>
          </nav>
        </div>
      </footer>
    </>
  );
}
