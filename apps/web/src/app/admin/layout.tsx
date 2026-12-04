import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { requireAdmin } from "@/lib/server/admin";

// Nada daqui entra nas buscas, e o endereço não vai a outros sites.
export const metadata: Metadata = {
  title: { default: "Administração", template: "%s · Administração" },
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

const LINKS = [
  { href: "/admin", label: "Visão geral" },
  { href: "/admin/relatorios", label: "Relatórios" },
  { href: "/admin/contas", label: "Contas" },
  { href: "/admin/planos", label: "Planos" },
  { href: "/admin/falhas", label: "Falhas" },
] as const;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // Para quem não é administrador, nada abaixo aparece: a tela "não existe".
  await requireAdmin();
  return (
    <>
      <header className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-x-4 px-4 py-3">
        <div className="flex items-center gap-3">
          <Logo />
          <span className="rounded-full bg-aura px-3 py-1 text-[0.8125rem] font-semibold text-on-aura">Administração</span>
        </div>
        <Link href="/hoje" className="flex min-h-11 items-center font-semibold text-brand underline">
          Voltar ao aplicativo
        </Link>
        <nav aria-label="Administração" className="flex w-full flex-wrap gap-x-1 border-b border-line">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="flex min-h-11 items-center px-3 font-semibold text-ink-muted hover:text-ink">
              {link.label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="mx-auto w-full max-w-5xl px-4 pb-16">
        <p className="mb-4 rounded-md bg-info-soft p-3 text-[0.8125rem] text-info">
          Só leitura. Aqui aparecem dados das contas (e-mail, datas e plano), nunca o que cada pessoa guarda no
          aplicativo. Cada consulta fica registrada.
        </p>
        {children}
      </main>
    </>
  );
}
