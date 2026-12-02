import type { SupabaseClient } from "@supabase/supabase-js";
import { headers } from "next/headers";
import QRCode from "qrcode";
import { ActionButton } from "@/components/action-button";
import { cancelInvite, createInvite } from "./actions";
import { CopyButton } from "./invite-parts";

interface Props {
  supabase: SupabaseClient;
  spaceId: string;
  role: "member" | "guardian";
  /** Texto do botão que gera o convite. */
  label: string;
  /** Quem entra no espaço, para o aviso. */
  spaceName: string;
}

/** O convite aberto de um papel, ou o botão para gerar. */
export async function InviteBox({ supabase, spaceId, role, label, spaceName }: Props) {
  const { data, error } = await supabase
    .from("invites")
    .select("id, code, expires_at")
    .eq("space_id", spaceId)
    .eq("role", role)
    .is("used_at", null)
    .is("revoked_at", null)
    .gt("expires_at", new Date().toISOString())
    .limit(1)
    .maybeSingle();
  if (error) throw new Error("invite_unavailable");

  if (!data) {
    return (
      <div className="flex flex-wrap gap-2">
        <ActionButton action={createInvite.bind(null, spaceId, role)}>{label}</ActionButton>
      </div>
    );
  }

  const requestHeaders = await headers();
  const host = requestHeaders.get("host") ?? "";
  const protocol = requestHeaders.get("x-forwarded-proto") ?? "http";
  const expires = new Intl.DateTimeFormat("pt-BR", {
    day: "numeric",
    month: "short",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(data.expires_at));

  const link = `${protocol}://${host}/convite/${data.code}`;
  // Gerado aqui no servidor: o endereço não é enviado a nenhum serviço de fora.
  const message = `Te convidei para o Aurevo. Entre por este link: ${link}`;
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(message)}`;
  const qr = await QRCode.toDataURL(link, { margin: 2, width: 440, errorCorrectionLevel: "M" });

  return (
    <div className="flex flex-col gap-3">
      <p className="text-ink-muted">
        Envie só para a pessoa certa: quem usar o convite entra {spaceName}
        {role === "guardian" && " como Responsável"}. Vale até {expires}, serve uma vez e você pode
        cancelar quando quiser.
      </p>
      <p
        data-invite={role}
        className="self-start rounded-md bg-surface-300 px-4 py-3 font-display text-2xl font-semibold tracking-wider break-all select-all"
      >
        {data.code}
      </p>
      <details>
        <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-brand">
          Mostrar QR code
        </summary>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={qr} alt="QR code do convite" width={220} height={220} className="mt-2 rounded-md bg-white" />
        <p className="mt-1 text-[0.8125rem] text-ink-muted">Quem apontar a câmera abre o convite.</p>
      </details>
      <div className="flex flex-wrap items-center gap-2">
        <CopyButton text={data.code} label="Copiar código" />
        <CopyButton text={link} label="Copiar link" />
        <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="button-ghost">
          Enviar pelo WhatsApp
        </a>
        <ActionButton
          action={cancelInvite.bind(null, data.id)}
          question="Cancelar este convite?"
          className="min-h-11 px-3 font-semibold text-ink-muted underline"
        >
          Cancelar convite
        </ActionButton>
      </div>
    </div>
  );
}
