import { LISTS } from "@aurevo/core";
import { ListTabs } from "../list-tabs";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/page-header";
import { pageSession } from "../../dinheiro/money-session";
import { LinkManager, type ActiveLink, type ListOption } from "./link-manager";

export const metadata: Metadata = { title: "Compartilhar uma lista" };

const SPACE_NAMES: Record<string, string> = { personal: "Pessoal", couple: "Casal", family: "Família" };

export default async function ShareListPage() {
  const session = await pageSession();
  if (!session) {
    return (
      <>
        <ListTabs current="/listas/compartilhar" />
        <PageHeader title="Compartilhar uma lista" />
        <EmptyState>Isto aparece aqui quando as contas estiverem ativadas.</EmptyState>
      </>
    );
  }
  const { supabase } = session;
  const [spaces, lists, links] = await Promise.all([
    supabase.from("spaces").select("id, kind").in("kind", ["personal", "couple", "family"]),
    supabase.from("lists").select("id, space_id, name").is("deleted_at", null).order("created_at"),
    supabase
      .from("list_links")
      .select("id, space_id, list, can_edit, expires_at")
      .is("revoked_at", null)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(20),
  ]);
  if (spaces.error || lists.error || links.error) {
    return (
      <>
        <ListTabs current="/listas/compartilhar" />
        <PageHeader title="Compartilhar uma lista" />
        <EmptyState>Não consegui carregar. Atualize a página para tentar de novo.</EmptyState>
      </>
    );
  }
  const options: ListOption[] = (spaces.data ?? []).flatMap((s) => {
    const where = SPACE_NAMES[s.kind as string] ?? "Espaço";
    return [
      ...Object.entries(LISTS).map(([key, name]) => ({ value: `${s.id}|${key}`, label: `${name} (${where})` })),
      ...(lists.data ?? []).filter((l) => l.space_id === s.id).map((l) => ({ value: `${s.id}|${l.id}`, label: `${l.name} (${where})` })),
    ];
  });
  const labelOf = new Map(options.map((o) => [o.value, o.label]));
  const active: ActiveLink[] = (links.data ?? []).map((l) => ({
    id: l.id as string,
    label: labelOf.get(`${l.space_id}|${l.list}`) ?? "Lista",
    canEdit: Boolean(l.can_edit),
    expiresAt: l.expires_at as string,
  }));
  return (
    <>
      <ListTabs current="/listas/compartilhar" />
      <PageHeader title="Compartilhar uma lista" />
      <div className="mx-auto max-w-2xl">
        <Link href="/listas" className="mb-3 inline-flex min-h-11 items-center font-semibold text-brand">← Listas</Link>
        <LinkManager options={options} active={active} />
      </div>
    </>
  );
}
