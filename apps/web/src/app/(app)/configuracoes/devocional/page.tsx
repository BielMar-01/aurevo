import type { Metadata } from "next";
import { Demo, SettingsPage, settingsSession } from "../parts";
import { DevotionalForm } from "./devotional-form";

export const metadata: Metadata = { title: "Devocional" };

export default async function DevotionalSettingsPage() {
  const session = await settingsSession();
  if (!session) return <Demo title="Devocional" />;
  const profile = await session.supabase
    .from("profiles")
    .select("devotional")
    .eq("id", session.userId)
    .single();
  if (profile.error) throw new Error("profile_unavailable");

  return (
    <SettingsPage title="Devocional">
      <section className="card flex flex-col gap-3">
        <p className="text-ink-muted">
          Um recurso opcional para quem quer começar o dia com um versículo da Bíblia. Fica desligado
          até você ligar, e vale em todos os seus aparelhos.
        </p>
        <DevotionalForm on={profile.data.devotional} />
        <ul className="list-disc space-y-1 pl-5 text-[0.8125rem] text-ink-muted">
          <li>Ligado, Hoje mostra o versículo do dia, o mesmo em todos os aparelhos.</li>
          <li>Desligado, nada do devocional aparece em nenhuma tela.</li>
          <li>Desligar não apaga nada: se ligar de novo, tudo volta como estava.</li>
        </ul>
      </section>
    </SettingsPage>
  );
}
