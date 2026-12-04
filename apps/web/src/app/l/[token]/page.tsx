import { LISTS, isFixedList } from "@aurevo/core";
import type { Metadata } from "next";
import { connection } from "next/server";
import { TOKEN_PATTERN, hashShareToken } from "@/lib/share-token";
import { createClient } from "@/lib/supabase/server";
import { SharedList, type SharedItem } from "./shared-list";

// O endereço é uma senha: não vai para buscadores nem sai no cabeçalho de quem clicar num link daqui.
export const metadata: Metadata = {
  title: "Lista compartilhada",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

interface View {
  list: string;
  name: string | null;
  can_edit: boolean;
  expires_at: string;
  items: SharedItem[];
}

function Closed() {
  return (
    <main className="mx-auto max-w-md px-4 py-16 text-center">
      <h1 className="font-display text-3xl font-semibold">Este link não funciona mais</h1>
      <p className="mt-2 text-ink-muted">Ele venceu ou foi desligado por quem compartilhou. Peça um link novo.</p>
    </main>
  );
}

export default async function SharedListPage({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  if (!TOKEN_PATTERN.test(token)) return <Closed />;
  const supabase = await createClient();
  if (!supabase) return <Closed />;
  const { data, error } = await supabase.rpc("shared_list_view", { p_hash: hashShareToken(token) });
  if (error || !data) return <Closed />;
  const view = data as View;
  const name = view.name ?? (isFixedList(view.list) ? LISTS[view.list] : "Lista");
  return (
    <main className="mx-auto max-w-md px-4 py-8">
      <p className="text-[0.8125rem] text-ink-muted">Lista compartilhada pelo Aurevo</p>
      <h1 className="font-display text-4xl font-semibold break-words">{name}</h1>
      <SharedList token={token} items={view.items} canEdit={view.can_edit} expiresAt={view.expires_at} />
    </main>
  );
}
