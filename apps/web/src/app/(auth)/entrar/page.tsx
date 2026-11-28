import type { Metadata } from "next";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Entrar" };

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
    </>
  );
}
