import { todayInSaoPaulo } from "@aurevo/core";
import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Fragment } from "react";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/fields";
import { EmptyState, PageHeader } from "@/components/page-header";
import { SignOutButton } from "@/components/sign-out-button";
import { ThemeChooser } from "@/components/theme-chooser";
import { fetchAll } from "@/lib/server/fetch-all";
import { createClient } from "@/lib/supabase/server";
import { saveName } from "./actions";
import { ActiveDays } from "./active-days";
import { PhotoEditor } from "./photo-editor";

export const metadata: Metadata = { title: "Perfil" };

const longDate = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "long",
  timeZone: "America/Sao_Paulo",
});

const LINKS = [
  { href: "/espacos", title: "Espaços", text: "Casal, Família e onde nasce o que é novo." },
  { href: "/avisos", title: "Avisos", text: "Lembretes e horário de silêncio." },
  { href: "/perfil/falhas", title: "Registro de falhas", text: "O que deu errado no app, sem o seu conteúdo." },
];

export default async function ProfilePage() {
  await connection();
  const supabase = await createClient();
  if (!supabase) {
    return (
      <>
        <PageHeader title="Perfil" />
        <EmptyState>Entre com uma conta para ver o seu perfil.</EmptyState>
        <section className="card mt-4">
          <h2 className="mb-3 font-display text-2xl font-semibold">Tema</h2>
          <ThemeChooser />
        </section>
      </>
    );
  }
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  const userId = data.claims.sub;

  const [profile, days] = await Promise.all([
    supabase.from("profiles").select("display_name, created_at, avatar_path").eq("id", userId).single(),
    fetchAll<{ day: string }>((from, to) =>
      supabase.from("activity_days").select("day").eq("user_id", userId).order("day").range(from, to),
    ).catch(() => null),
  ]);
  if (profile.error) throw new Error("profile_unavailable");
  const name = String(profile.data.display_name);

  return (
    <>
      <PageHeader title="Perfil" />
      <div className="mx-auto flex max-w-2xl flex-col gap-4">
        <section className="card flex flex-col gap-4">
          <PhotoEditor hasPhoto={Boolean(profile.data.avatar_path)} />
        </section>

        <section className="card">
          <h2 className="font-display text-2xl font-semibold">Dados do cadastro</h2>
          <dl className="mt-2 mb-4 flex flex-col gap-2">
            <div>
              <dt className="text-[13px] text-ink-muted">E-mail</dt>
              <dd className="font-semibold break-all">{String(data.claims.email ?? "")}</dd>
            </div>
            <div>
              <dt className="text-[13px] text-ink-muted">Conta criada em</dt>
              <dd className="font-semibold">{longDate.format(new Date(profile.data.created_at))}</dd>
            </div>
          </dl>
          <ActionForm action={saveName} submitLabel="Salvar nome" successMessage="Nome salvo.">
            {/* A chave fica no campo, para a confirmação não sumir. */}
            <Fragment key={name}>
              <Field label="Seu nome" name="name" maxLength={80} autoComplete="name" defaultValue={name} required />
            </Fragment>
          </ActionForm>
        </section>

        {days ? (
          <ActiveDays days={days.map((row) => row.day)} today={todayInSaoPaulo()} />
        ) : (
          <EmptyState>Não consegui carregar os dias ativos agora.</EmptyState>
        )}

        <section className="card">
          <h2 className="font-display text-2xl font-semibold">Aparência</h2>
          <p className="mt-1 mb-3 text-ink-muted">
            Vale para este aparelho. Automático acompanha o tema do celular ou do computador.
          </p>
          <ThemeChooser />
        </section>

        {LINKS.map((link) => (
          <Link key={link.href} href={link.href} className="card flex items-center justify-between gap-3">
            <span>
              <span className="block font-display text-2xl font-semibold">{link.title}</span>
              <span className="text-ink-muted">{link.text}</span>
            </span>
            <ChevronRight aria-hidden className="size-6 shrink-0 text-brand" />
          </Link>
        ))}

        <div className="flex flex-wrap items-start gap-3">
          {/* Download de arquivo, não navegação entre telas. */}
          <a href="/api/export" download className="button-ghost">
            Baixar meus dados
          </a>
          <SignOutButton />
        </div>
      </div>
    </>
  );
}
