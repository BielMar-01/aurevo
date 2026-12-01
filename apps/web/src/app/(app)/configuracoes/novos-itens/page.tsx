import { defaultSpace, type SharedSpace } from "@aurevo/core";
import type { Metadata } from "next";
import Link from "next/link";
import { loadSharedSpaces } from "@/lib/server/couple";
import { DefaultShare } from "../../espacos/default-share";
import { Demo, SettingsPage, settingsSession } from "../parts";

export const metadata: Metadata = { title: "Itens novos" };

export default async function NewItemsPage() {
  const session = await settingsSession();
  if (!session) return <Demo title="Itens novos" />;
  const [shared, profile] = await Promise.all([
    loadSharedSpaces(session.supabase, session.userId),
    session.supabase.from("profiles").select("default_share").eq("id", session.userId).single(),
  ]);
  if (profile.error) throw new Error("profile_unavailable");
  // A escolha só faz sentido para quem tem Casal ou Família.
  const spaces: SharedSpace[] = [
    ...(shared.couple ? (["couple"] as const) : []),
    ...(shared.family ? (["family"] as const) : []),
  ];
  const current =
    defaultSpace({
      tasks: [],
      habits: [],
      couple: shared.couple && { partnerName: null },
      family: shared.family && { otherNames: [] },
      defaultShare: profile.data.default_share,
    }) ?? "personal";

  return (
    <SettingsPage title="Itens novos">
      {spaces.length > 0 ? (
        <DefaultShare current={current} spaces={spaces} />
      ) : (
        <p className="card">
          Tudo o que você cria é só seu. Quando tiver um Casal ou uma Família em{" "}
          <Link href="/espacos" className="font-semibold text-brand underline">
            Espaços
          </Link>
          , dá para escolher aqui onde o que é novo nasce.
        </p>
      )}
    </SettingsPage>
  );
}
