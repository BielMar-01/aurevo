import type { NextRequest } from "next/server";
import { apiSession, json, sameOrigin } from "@/lib/server/api";
import { photoResponse, readJpeg } from "@/lib/server/jpeg";
import { HABIT_PHOTO_BUCKET, removeFolder } from "@/lib/server/photos";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const missing = () => new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });

type Session = Extract<Awaited<ReturnType<typeof apiSession>>, { userId: string }>;

/** O hábito ou item de lista, se a pessoa o enxerga (a RLS decide). */
async function visibleItem({ supabase }: Session, id: string) {
  const found = await supabase
    .from("items")
    .select("id, owner_id, data")
    .eq("id", id)
    .in("kind", ["habit", "list_item", "task"])
    .is("deleted_at", null)
    .maybeSingle();
  return found.error ? undefined : found.data;
}

export async function GET(request: NextRequest) {
  const session = await apiSession();
  if ("response" in session) return session.response;
  const id = request.nextUrl.searchParams.get("id") ?? "";
  if (!UUID.test(id)) return missing();
  const item = await visibleItem(session, id);
  if (item === undefined) return json({ error: "temporary" }, 503);
  const image = item?.data.image as string | undefined;
  if (!image?.startsWith("photo:")) return missing();
  // O armazenamento tem a própria regra: só entrega a quem enxerga o item.
  const file = await session.supabase.storage.from(HABIT_PHOTO_BUCKET).download(image.slice(6));
  return file.error ? missing() : photoResponse(file.data);
}

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return json({ error: "forbidden" }, 403);
  const session = await apiSession();
  if ("response" in session) return session.response;
  const { supabase, userId } = session;
  const id = request.nextUrl.searchParams.get("id") ?? "";
  if (!UUID.test(id)) return json({ error: "invalid" }, 400);
  const body = await readJpeg(request);
  if ("response" in body) return body.response;

  const item = await visibleItem(session, id);
  if (item === undefined) return json({ error: "temporary" }, 503);
  // Só quem criou põe foto. Um item ainda não sincronizado também cai aqui.
  if (item?.owner_id !== userId) return json({ error: "not_found" }, 404);

  const folder = `${userId}/${id}`;
  const path = `${folder}/${Date.now()}.jpg`;
  const uploaded = await supabase.storage
    .from(HABIT_PHOTO_BUCKET)
    .upload(path, body.bytes, { contentType: "image/jpeg" });
  if (uploaded.error) return json({ error: "temporary" }, 503);
  const saved = await supabase.rpc("set_item_image", { p_item: id, p_image: `photo:${path}` });
  if (saved.error || !saved.data) {
    await supabase.storage.from(HABIT_PHOTO_BUCKET).remove([path]);
    return json({ error: "temporary" }, 503);
  }
  // As anteriores não ficam guardadas.
  await removeFolder(supabase, HABIT_PHOTO_BUCKET, folder, path);
  return json({ ok: true });
}
