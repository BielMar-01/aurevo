import type { Metadata } from "next";
import Link from "next/link";
import { SignInForm } from "./sign-in-form";

// A entrada não precisa aparecer nas buscas.
export const metadata: Metadata = { title: "Entrar", robots: { index: false, follow: true } };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ aviso?: string }>;
}) {
  const { aviso } = await searchParams;

  return (
    <>
      {aviso === "link-invalido" && (
        <p role="status" className="rounded-md bg-warning-soft p-4 text-warning">
          Este link expirou ou já foi usado. Tente entrar com sua senha.
        </p>
      )}
      {aviso === "conta-excluida" && (
        <p role="status" className="rounded-md bg-info-soft p-4 text-info">
          Sua conta foi excluída.
        </p>
      )}
      <SignInForm />
      <Link href="/kids/parear" className="flex min-h-11 items-center justify-center text-ink-muted underline">
        É o aparelho de uma criança? Conectar com um código
      </Link>
    </>
  );
}
