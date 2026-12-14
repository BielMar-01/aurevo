import { exerciseGuide } from "@aurevo/core";

/**
 * "Como fazer" de um exercício: o texto do catálogo ou o que a pessoa escreveu, e o espaço de
 * imagem ou vídeo, que só aparece quando o exercício tiver o material.
 */
export function ExerciseHowTo({
  id,
  description,
  compact,
}: {
  id: string;
  description?: string | null;
  /** Dentro do treino em andamento: sem título, em letra menor. */
  compact?: boolean;
}) {
  const { howTo, media } = exerciseGuide(id, description);
  if (!howTo && !media) return null;
  return (
    <div className={compact ? "" : "flex flex-col gap-2"}>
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
