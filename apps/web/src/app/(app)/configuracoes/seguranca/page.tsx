import type { Metadata } from "next";
import { Demo, SettingsPage, settingsSession } from "../parts";
import { TwoFactor } from "./two-factor";
import { AccountForms } from "./account-forms";

export const metadata: Metadata = { title: "Segurança" };

export default async function SecurityPage({ searchParams }: { searchParams: Promise<{ para?: string }> }) {
  const session = await settingsSession();
  if (!session) return <Demo title="Segurança" />;
  const { data } = await session.supabase.auth.mfa.listFactors();
  const verified = (data?.totp ?? []).filter((factor) => factor.status === "verified");
  const { data: claims } = await session.supabase.auth.getClaims();
  const forAdmin = (await searchParams).para === "admin";

  return (
    <SettingsPage title="Segurança">
      {forAdmin && (
        <p role="status" className="rounded-md bg-warning-soft p-4 text-warning">
          Para abrir a Administração, ligue a verificação em duas etapas abaixo.
        </p>
      )}
      <TwoFactor factors={verified.map((factor) => ({ id: factor.id }))} />
      <AccountForms email={typeof claims?.claims.email === "string" ? claims.claims.email : ""} />
    </SettingsPage>
  );
}
