import type { Metadata } from "next";
import { Demo, SettingsPage, settingsSession } from "../parts";
import { TrashList, type TrashRow } from "./trash-list";

export const metadata: Metadata = { title: "Lixeira" };

/** O começo da janela de 30 dias. Fora do componente, porque depende da hora. */
const windowStart = () => new Date(Date.now() - 30 * 86_400_000).toISOString();

export default async function TrashPage() {
  const session = await settingsSession();
  if (!session) return <Demo title="Lixeira" />;
  const since = windowStart();
  // A segurança em linhas já deixa ver só o que é seu ou do que você compartilha.
  const { data, error } = await session.supabase
    .from("items")
    .select("id, kind, title, deleted_at, visibility")
    .in("kind", ["task", "habit", "list_item"])
    .not("deleted_at", "is", null)
    .gte("deleted_at", since)
    .order("deleted_at", { ascending: false })
    .limit(100);
  if (error) throw new Error("trash_unavailable");
  const rows: TrashRow[] = (data ?? []).map((row) => ({
    id: row.id as string,
    kind: row.kind as TrashRow["kind"],
    title: row.title as string,
    deletedAt: row.deleted_at as string,
    shared: row.visibility === "shared",
  }));
  return (
    <SettingsPage title="Lixeira">
      <p className="mb-3 text-ink-muted">
        Tarefas, hábitos e itens de lista excluídos ficam aqui por 30 dias. Depois, somem de vez. Dinheiro e contas não
        passam pela lixeira.
      </p>
      <TrashList rows={rows} />
    </SettingsPage>
  );
}
