import type { SupabaseClient } from "@supabase/supabase-js";

/** Armazenamento privado das fotos. Cada pessoa só alcança a própria pasta. */
export const PHOTO_BUCKET = "avatars";

/** Apaga os arquivos da pasta da pessoa, menos o que deve ficar. */
export async function removePhotos(
  supabase: SupabaseClient,
  userId: string,
  keep?: string,
): Promise<boolean> {
  const files = await supabase.storage.from(PHOTO_BUCKET).list(userId, { limit: 100 });
  if (files.error) return false;
  const paths = files.data.map((file) => `${userId}/${file.name}`).filter((path) => path !== keep);
  if (paths.length === 0) return true;
  return !(await supabase.storage.from(PHOTO_BUCKET).remove(paths)).error;
}
