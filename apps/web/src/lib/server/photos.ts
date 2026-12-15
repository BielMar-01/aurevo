import type { SupabaseClient } from "@supabase/supabase-js";

/** Armazenamento privado das fotos. Cada pessoa só alcança a própria pasta. */
export const PHOTO_BUCKET = "avatars";
/** Fotos de hábitos: dono/item/arquivo. Quem enxerga o hábito vê a foto dele. */
export const HABIT_PHOTO_BUCKET = "habit-photos";
/** Fotos próprias dos exercícios: pessoa/exercício/arquivo. Só quem as guardou alcança (RN-214). */
export const EXERCISE_PHOTO_BUCKET = "exercise-photos";

/** Apaga os arquivos de uma pasta, menos o que deve ficar. */
export async function removeFolder(
  supabase: SupabaseClient,
  bucket: string,
  folder: string,
  keep?: string,
): Promise<boolean> {
  const files = await supabase.storage.from(bucket).list(folder, { limit: 100 });
  if (files.error) return false;
  const paths = files.data.map((file) => `${folder}/${file.name}`).filter((path) => path !== keep);
  if (paths.length === 0) return true;
  return !(await supabase.storage.from(bucket).remove(paths)).error;
}

/** A foto do perfil. */
export const removePhotos = (supabase: SupabaseClient, userId: string, keep?: string) =>
  removeFolder(supabase, PHOTO_BUCKET, userId, keep);

/** Todas as fotos de hábitos da pessoa: uma pasta por hábito. */
export async function removeHabitPhotos(supabase: SupabaseClient, userId: string) {
  // Pasta vazia some da listagem; o limite de voltas evita um laço se algo não sair.
  for (let round = 0; round < 50; round++) {
    const folders = await supabase.storage.from(HABIT_PHOTO_BUCKET).list(userId, { limit: 100 });
    if (folders.error) return false;
    if (folders.data.length === 0) return true;
    for (const folder of folders.data) {
      const path = `${userId}/${folder.name}`;
      if (!(await removeFolder(supabase, HABIT_PHOTO_BUCKET, path))) return false;
    }
  }
  return false;
}

/** Todas as fotos de exercícios da pessoa: uma pasta por exercício. */
export async function removeExercisePhotos(supabase: SupabaseClient, userId: string) {
  for (let round = 0; round < 50; round++) {
    const folders = await supabase.storage.from(EXERCISE_PHOTO_BUCKET).list(userId, { limit: 100 });
    if (folders.error) return false;
    if (folders.data.length === 0) return true;
    for (const folder of folders.data) {
      if (!(await removeFolder(supabase, EXERCISE_PHOTO_BUCKET, `${userId}/${folder.name}`))) return false;
    }
  }
  return false;
}
