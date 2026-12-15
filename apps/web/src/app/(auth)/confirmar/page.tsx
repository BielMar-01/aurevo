import { Heading } from "@/components/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { CONFIRM_KINDS, isConfirmType } from "@/lib/confirm";
import { ConfirmForm } from "./confirm-form";

export const metadata: Metadata = {
  title: "Confirmar",
  // O endereço traz um código de uso único: nada de indexar nem de enviar a outros sites.
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

/**
 * O destino dos links dos e-mails. Abrir a página não gasta o código: só o botão gasta. Assim os
 * programas de e-mail que abrem os links antes da pessoa não inutilizam o link.
 */
export default async function ConfirmPage({
  searchParams,
}: {
  searchParams: Promise<{ token_hash?: string; type?: string }>;
}) {
  const { token_hash: tokenHash, type } = await searchParams;

  if (!tokenHash || !isConfirmType(type) || !/^[\w-]{10,200}$/.test(tokenHash)) {
    return (
      <div className="card flex flex-col gap-3">
        <Heading level={2} as="h1">Link incompleto</Heading>
        <p className="text-ink-muted">
          Este link está incompleto ou foi alterado. Abra de novo o e-mail e use o botão que veio nele.
        </p>
        <Link href="/entrar" className="button-ghost">
          Ir para Entrar
        </Link>
      </div>
    );
  }

  const { title, text, button } = CONFIRM_KINDS[type];
  return (
    <div className="card flex flex-col gap-3">
      <Heading level={2} as="h1">{title}</Heading>
      <p className="text-ink-muted">{text}</p>
      <ConfirmForm type={type} tokenHash={tokenHash} button={button} />
    </div>
  );
}
