import { Heading } from "@/components/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Logo } from "@/components/logo";
import { createClient } from "@/lib/supabase/server";
import { PairForm } from "./pair-form";

export const metadata: Metadata = { title: "Conectar aparelho" };

export default async function PairPage() {
  await connection();
  const supabase = await createClient();
  const signedIn = Boolean(supabase && (await supabase.auth.getClaims()).data?.claims);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-4 py-8">
      <Logo />
      <Heading level={2} as="h1">Aparelho da criança</Heading>
      {signedIn ? (
        <div className="card">
          <p>
            Há uma conta aberta neste aparelho. Para entregar a uma criança, primeiro saia da conta em
            Espaços. Depois, volte aqui com o código.
          </p>
          <Link href="/espacos" className="button-primary mt-3">
            Ir para Espaços
          </Link>
        </div>
      ) : (
        <>
          <p className="text-ink-muted">
            Digite o código que um responsável gerou no Modo Kids. Este aparelho vai mostrar só as
            missões, os pontos e as recompensas daquela criança.
          </p>
          <PairForm />
          <Link href="/entrar" className="min-h-11 text-center font-semibold text-brand underline">
            Sou adulto e quero entrar na minha conta
          </Link>
        </>
      )}
    </main>
  );
}
