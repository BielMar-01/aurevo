"use client";

import { captionFor, SHARE_FORMATS, SOCIAL_TARGETS, type ShareCard, type ShareFormat } from "@aurevo/core";
import { Download, Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ModalButton } from "@/components/modal";
import { canvasBlob, drawShareCard } from "@/lib/share-card";

function ShareBody({ card }: { card: ShareCard }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [format, setFormat] = useState<ShareFormat>("feed");
  const [caption, setCaption] = useState(() => captionFor(card, location.origin));
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (canvas.current) void drawShareCard(canvas.current, card, format);
  }, [card, format]);

  async function file() {
    const blob = canvas.current ? await canvasBlob(canvas.current) : null;
    return blob ? new File([blob], `aurevo-${card.kind}.png`, { type: "image/png" }) : null;
  }

  async function share() {
    setMessage("");
    const image = await file();
    if (!image) return setMessage("Não consegui montar a imagem.");
    const data = { files: [image], text: caption };
    if (navigator.canShare?.(data)) {
      try {
        await navigator.share(data);
      } catch {
        // A pessoa fechou a janela de compartilhar: nada a fazer.
      }
      return;
    }
    download(image);
    setMessage("Este aparelho não abre o compartilhar. A imagem foi baixada: publique-a com a legenda copiada.");
    void navigator.clipboard?.writeText(caption).catch(() => {});
  }

  function download(image: File) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(image);
    link.download = image.name;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  return (
    <div className="flex flex-col gap-3">
      <canvas ref={canvas} role="img" aria-label="Prévia do cartão para compartilhar" className="mx-auto max-h-[50vh] w-auto max-w-full rounded-md border border-line" />
      <div role="group" aria-label="Formato" className="flex flex-wrap gap-1.5">
        {(Object.keys(SHARE_FORMATS) as ShareFormat[]).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={format === key}
            onClick={() => setFormat(key)}
            className={`min-h-11 rounded-full px-4 text-[0.8125rem] font-semibold ${format === key ? "bg-brand text-on-brand" : "bg-surface-300 text-ink-muted"}`}
          >
            {SHARE_FORMATS[key].label}
          </button>
        ))}
      </div>
      <label>
        <span className="text-sm font-semibold">Legenda (você pode mudar)</span>
        <textarea
          value={caption}
          onChange={(event) => setCaption(event.target.value)}
          rows={4}
          maxLength={600}
          className="mt-1 w-full rounded-md border border-line-strong bg-surface-100 p-3"
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="button-primary" onClick={() => void share()}>
          <Share2 aria-hidden className="size-4" /> Compartilhar
        </button>
        <button type="button" className="button-ghost" onClick={async () => { const image = await file(); if (image) download(image); }}>
          <Download aria-hidden className="size-4" /> Baixar a imagem
        </button>
        <button
          type="button"
          className="button-ghost"
          onClick={() => void navigator.clipboard?.writeText(caption).then(() => setMessage("Legenda copiada."), () => setMessage("Não consegui copiar."))}
        >
          Copiar a legenda
        </button>
      </div>
      <div role="group" aria-label="Abrir direto em uma rede" className="flex flex-wrap items-center gap-2">
        <span className="text-[0.8125rem] font-semibold text-ink-muted">Abrir em:</span>
        {SOCIAL_TARGETS.map((target) => (
          <a
            key={target.key}
            href={target.href(caption, location.origin)}
            target="_blank"
            rel="noopener noreferrer"
            className="button-ghost min-h-11"
            // A imagem não vai pelo link: baixa junto, para a pessoa anexar na publicação.
            onClick={async () => {
              const image = await file();
              if (image) download(image);
            }}
          >
            {target.label}
          </a>
        ))}
      </div>
      <p className="text-[0.8125rem] text-ink-muted">
        Instagram não aceita publicar por link: use <b>Compartilhar</b> no celular, ou baixe a imagem e publique por lá.
        Nas outras redes, a imagem é baixada junto para você anexar.
      </p>
      {message && <p role="status" className="text-ink-muted">{message}</p>}
      <p className="text-[0.8125rem] text-ink-muted">
        A Aurevo não publica nada por você. A imagem mostra só o que está acima, sem valores de dinheiro nem nomes de outras pessoas.
      </p>
    </div>
  );
}

/** Abre a prévia do cartão e deixa compartilhar pelo aparelho (Instagram, LinkedIn e outros), baixar ou copiar a legenda. */
export function ShareButton({ card, label = "Compartilhar" }: { card: ShareCard; label?: string }) {
  return (
    <ModalButton label={label} title="Compartilhar conquista" variant="ghost">
      <ShareBody card={card} />
    </ModalButton>
  );
}
