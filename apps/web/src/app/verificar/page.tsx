import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Logo } from "@/components/logo";
import { SignOutButton } from "@/components/sign-out-button";
import { createClient } from "@/lib/supabase/server";
import { VerifyForm } from "./verify-form";

export const metadata: Metadata = {
  title: "Verificação",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/** Só caminhos do próprio aplicativo: nada de endereço de fora. */
const safePath = (value: string | undefined) =>
  value && /^\/[A-Za-z0-9/_-]*$/.test(value) && !value.startsWith("//") ? value : "/hoje";

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ proximo?: string }> }) {
  await connection();
  const next = safePath((await searchParams).proximo);
  const supabase = await createClient();
  if (!supabase) redirect("/entrar");
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  // Já verificada, ou sem verificação ligada: nada a fazer aqui.
  if (data.claims.aal === "aal2") redirect(next);
  const { data: factors } = await supabase.auth.mfa.listFactors();
  if (!(factors?.totp ?? []).some((f) => f.status === "verified")) redirect(next);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-4 py-10">
      <Logo />
      <VerifyForm next={next} />
      <SignOutButton />
    </main>
  );
}
