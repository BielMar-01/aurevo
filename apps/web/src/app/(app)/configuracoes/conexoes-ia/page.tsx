import type { Metadata } from "next";
import { SITE } from "@/lib/site";
import { Demo, SettingsPage, settingsSession } from "../parts";
import { Connections, type TokenRow } from "./connections";

export const metadata: Metadata = { title: "Conexões com IA" };

export default async function AiConnectionsPage() {
  const session = await settingsSession();
  if (!session) return <Demo title="Conexões com IA" />;
  const { data, error } = await session.supabase
    .from("api_tokens")
    .select("id, name, scopes, created_at, last_used_at, expires_at")
    .is("revoked_at", null)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) throw new Error("tokens_unavailable");
  const rows: TokenRow[] = (data ?? []).map((row) => ({
    id: row.id as string,
    name: row.name as string,
    scopes: row.scopes as string[],
    createdAt: row.created_at as string,
    lastUsedAt: (row.last_used_at as string | null) ?? null,
    expiresAt: (row.expires_at as string | null) ?? null,
  }));
  return (
    <SettingsPage title="Conexões com IA">
      <Connections rows={rows} siteUrl={SITE.url} />
    </SettingsPage>
  );
}
