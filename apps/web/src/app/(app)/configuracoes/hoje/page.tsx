import type { Metadata } from "next";
import { Demo, SettingsPage, settingsSession } from "../parts";
import { TodayCardsForm } from "./today-cards-form";
import { TodayOrder } from "./today-order";

export const metadata: Metadata = { title: "Tela Hoje" };

export default async function TodaySettingsPage() {
  const session = await settingsSession();
  if (!session) return <Demo title="Tela Hoje" />;
  const profile = await session.supabase
    .from("profiles")
    .select("hidden_today")
    .eq("id", session.userId)
    .single();
  if (profile.error) throw new Error("profile_unavailable");
  const hidden: string[] = profile.data.hidden_today;

  return (
    <SettingsPage title="Tela Hoje">
      <section className="card">
        <p className="mb-2 text-ink-muted">
          Marque o que quer ver em Hoje. Vale em todos os seus aparelhos. O que você esconder
          continua existindo nas outras telas, e os avisos não mudam.
        </p>
        <TodayCardsForm hidden={hidden} />
      </section>
      <TodayOrder />
    </SettingsPage>
  );
}
