import { EXERCISE_KEY } from "@aurevo/core";
import type { NextRequest } from "next/server";
import { apiSession, json, sameOrigin } from "@/lib/server/api";
import { photoResponse, readJpeg } from "@/lib/server/jpeg";
import { EXERCISE_PHOTO_BUCKET, removeFolder } from "@/lib/server/photos";

/**
 * A foto própria de um exercício (RN-214): enviar, ver e tirar. Só a pessoa que a guardou alcança,
 * no banco (RLS) e no armazenamento (a pasta é dela).
 */
const missing = () => new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
const keyOf = (request: NextRequest) => {
  const id = request.nextUrl.searchParams.get("id") ?? "";
  return EXERCISE_KEY.test(id) ? id : null;
};

export async function GET(request: NextRequest) {
  const session = await apiSession();
  if ("response" in session) return session.response;
  const id = keyOf(request);
  if (!id) return missing();
  const row = await session.supabase.from("exercise_photos").select("path").eq("exercise", id).maybeSingle();
  if (row.error) return json({ error: "temporary" }, 503);
  if (!row.data) return missing();
  const file = await session.supabase.storage.from(EXERCISE_PHOTO_BUCKET).download(row.data.path);
  return file.error ? missing() : photoResponse(file.data);
}

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return json({ error: "forbidden" }, 403);
  const session = await apiSession();
  if ("response" in session) return session.response;
  const { supabase, userId } = session;
  const id = keyOf(request);
  if (!id) return json({ error: "invalid" }, 400);
  const body = await readJpeg(request);
  if ("response" in body) return body.response;

  const folder = `${userId}/${id}`;
  const path = `${folder}/${Date.now()}.jpg`;
  const uploaded = await supabase.storage.from(EXERCISE_PHOTO_BUCKET).upload(path, body.bytes, { contentType: "image/jpeg" });
  if (uploaded.error) return json({ error: "temporary" }, 503);
  const saved = await supabase.rpc("set_exercise_photo", { p_exercise: id, p_path: path });
  if (saved.error) {
    await supabase.storage.from(EXERCISE_PHOTO_BUCKET).remove([path]);
    // O limite de 100 fotos não se resolve tentando de novo.
    if (saved.error.message.includes("too_many_photos")) return json({ error: "too_many" }, 409);
    return saved.error.message.includes("invalid_") ? json({ error: "invalid" }, 400) : json({ error: "temporary" }, 503);
  }
  // A anterior não fica guardada.
  await removeFolder(supabase, EXERCISE_PHOTO_BUCKET, folder, path);
  return json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  if (!sameOrigin(request)) return json({ error: "forbidden" }, 403);
  const session = await apiSession();
  if ("response" in session) return session.response;
  const id = keyOf(request);
  if (!id) return json({ error: "invalid" }, 400);
  const cleared = await session.supabase.rpc("clear_exercise_photo", { p_exercise: id });
  if (cleared.error) return json({ error: "temporary" }, 503);
  // O arquivo sai junto; se falhar, a linha já foi e o arquivo solto fica sem ninguém que o alcance.
  await removeFolder(session.supabase, EXERCISE_PHOTO_BUCKET, `${session.userId}/${id}`);
  return json({ ok: true });
}
