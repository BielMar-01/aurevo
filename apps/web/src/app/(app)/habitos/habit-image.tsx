"use client";

import { ART_KEYS, NO_ART, suggestArt, type ArtKey, type Habit } from "@aurevo/core";
import { useState } from "react";
import { Art } from "@/components/art";

/** A ilustração escolhida ou, sem escolha, a sugerida pelo nome. */
export function artOf(habit: Pick<Habit, "image" | "title">): ArtKey | null {
  if (habit.image === `art:${NO_ART}`) return null;
  const chosen = habit.image?.startsWith("art:") ? habit.image.slice(4) : null;
  return ART_KEYS.includes(chosen as ArtKey) ? (chosen as ArtKey) : suggestArt(habit.title);
}

interface PictureProps {
  id: string;
  image?: string | null;
  /** O que mostrar sem foto, ou quando ela não carrega. */
  art: ArtKey | null;
  className: string;
}

/** A foto de um hábito ou item de lista. Sem rede, ela dá lugar à ilustração. */
export function Picture({ id, image, art, className }: PictureProps) {
  const photo = image?.startsWith("photo:") ? image : null;
  const src = photo && `/api/habits/photo?id=${id}&v=${photo.split("/").pop()}`;
  const [failed, setFailed] = useState<string>();
  // "Sem imagem": nem a ilustração sugerida pelo nome aparece.
  if (image === `art:${NO_ART}`) return null;
  if (!src || failed === src) return <Art name={art} className={className} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a foto é privada e não passa pelo otimizador
    <img
      src={src}
      alt=""
      data-photo
      className={`shrink-0 rounded-md object-cover ${className}`}
      onError={() => setFailed(src)}
    />
  );
}

/** A imagem do hábito. */
export function HabitImage({
  habit,
  className = "size-16",
}: {
  habit: Pick<Habit, "id" | "image" | "title">;
  className?: string;
}) {
  return <Picture id={habit.id} image={habit.image} art={artOf(habit)} className={className} />;
}
