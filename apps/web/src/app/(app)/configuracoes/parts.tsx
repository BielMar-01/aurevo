import { ArrowLeft, ChevronRight, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { EmptyState, PageHeader } from "@/components/page-header";
import { createClient } from "@/lib/supabase/server";

interface SettingsLink {
  href: string;
  title: string;
  text: string;
  icon: LucideIcon;
}

export function SettingsLinks({ links }: { links: SettingsLink[] }) {
  return (
    <ul className="ruled">
      {links.map(({ href, title, text, icon: Icon }) => (
        <li key={href} className="first:border-t-0!">
          <Link href={href} className="flex min-h-16 items-center gap-3 py-2">
            <Icon aria-hidden className="size-6 shrink-0 text-brand" strokeWidth={1.75} />
            <span className="min-w-0 flex-1">
              <span className="block font-display text-xl font-semibold">{title}</span>
              <span className="block text-[0.8125rem] text-ink-muted">{text}</span>
            </span>
            <ChevronRight aria-hidden className="size-5 shrink-0 text-ink-muted" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Cada ajuste tem a própria página, curta, com volta para a lista. */
export function SettingsPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <PageHeader title={title} />
      <Link href="/configuracoes" className="mb-3 inline-flex min-h-11 items-center gap-2 font-semibold text-brand">
        <ArrowLeft aria-hidden className="size-5" />
        Voltar para Configurações
      </Link>
      <div className="mx-auto flex max-w-2xl flex-col gap-4">{children}</div>
    </>
  );
}

/** A sessão da pessoa, ou null no modo demonstração. */
export async function settingsSession() {
  await connection();
  const supabase = await createClient();
  if (!supabase) return null;
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  return { supabase, userId: data.claims.sub };
}

export const Demo = ({ title }: { title: string }) => (
  <SettingsPage title={title}>
    <EmptyState>Entre com uma conta para mudar este ajuste.</EmptyState>
  </SettingsPage>
);
