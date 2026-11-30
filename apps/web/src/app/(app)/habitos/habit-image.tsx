"use client";

import { ART_KEYS, suggestArt, type ArtKey, type Habit } from "@aurevo/core";
import { useState } from "react";
import { Art } from "@/components/art";

/** A ilustração escolhida ou, sem escolha, a sugerida pelo nome. */
export function artOf(habit: Pick<Habit, "image" | "title">): ArtKey | null {
  const chosen = habit.image?.startsWith("art:") ? habit.image.slice(4) : null;
  return ART_KEYS.includes(chosen as ArtKey) ? (chosen as ArtKey) : suggestArt(habit.title);
}

/** A imagem do hábito. Sem rede, uma foto dá lugar à ilustração. */
export function HabitImage({
  habit,
  className = "size-16",
}: {
  habit: Pick<Habit, "id" | "image" | "title">;
  className?: string;
}) {
  const photo = habit.image?.startsWith("photo:") ? habit.image : null;
  const src = photo && `/api/habits/photo?id=${habit.id}&v=${photo.split("/").pop()}`;
  const [failed, setFailed] = useState<string>();
  if (!src || failed === src) return <Art name={artOf(habit)} className={className} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a foto é privada e não passa pelo otimizador
    <img
      src={src}
      alt=""
      data-habit-photo
      className={`shrink-0 rounded-md object-cover ${className}`}
      onError={() => setFailed(src)}
    />
  );
}
