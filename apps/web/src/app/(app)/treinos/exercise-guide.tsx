"use client";

import { exerciseGuide } from "@aurevo/core";

/**
 * "Como fazer" de um exercício: o texto do catálogo ou o que a pessoa escreveu no próprio exercício,
 * a foto que a própria pessoa guardou (RN-214) e o espaço de imagem ou vídeo de demonstração, que só
 * aparece quando o exercício tiver o material.
 */
export function ExerciseHowTo({
  id,
  description,
  photo,
  compact,
}: {
  id: string;
  description?: string | null;
  /** A foto própria deste exercício, só da pessoa. */
  photo?: string | null;
  /** Dentro do treino em andamento: sem título, em letra menor. */
  compact?: boolean;
}) {
  const { howTo, media } = exerciseGuide(id, description);
  if (!howTo && !media && !photo) return null;
  return (
    <div className={compact ? "" : "flex flex-col gap-2"}>
      {photo && (
        // eslint-disable-next-line @next/next/no-img-element -- foto privada da própria pessoa, servida pelo app
        <img
          src={photo}
          alt="Minha foto deste exercício"
          // Sem internet a foto não carrega: some em vez de mostrar uma imagem quebrada.
          onError={(event) => {
            event.currentTarget.hidden = true;
          }}
          className="max-h-72 w-full max-w-sm rounded-md object-contain"
        />
      )}
      {media?.image && (
        // eslint-disable-next-line @next/next/no-img-element -- demonstração estática do exercício
        <img src={media.image} alt="" className="max-h-60 w-full max-w-sm rounded-md object-cover" />
      )}
      {media?.video && (
        <video src={media.video} controls playsInline preload="none" className="max-h-60 w-full max-w-sm rounded-md" />
      )}
      {howTo && (
        <div>
          {!compact && <h3 className="text-[0.8125rem] font-semibold text-ink-muted">Como fazer</h3>}
          <p className={`break-words whitespace-pre-wrap ${compact ? "text-[0.875rem] leading-5 text-ink-muted" : ""}`}>
            {howTo}
          </p>
        </div>
      )}
    </div>
  );
}
