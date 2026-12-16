import type { NextRequest } from "next/server";
import { apiSession, json, sameOrigin } from "@/lib/server/api";
import { photoResponse, readJpeg } from "@/lib/server/jpeg";
import { PHOTO_BUCKET, removePhotos } from "@/lib/server/photos";

type Session = Extract<Awaited<ReturnType<typeof apiSession>>, { userId: string }>;

async function currentPath({ supabase, userId }: Session) {
  const profile = await supabase.from("profiles").select("avatar_path").eq("id", userId).single();
  return profile.error ? undefined : (profile.data.avatar_path as string | null);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A foto de quem está com a sessão e, com `?user=`, a da outra pessoa do Casal (RN-217). */
export async function GET(request: NextRequest) {
  const session = await apiSession();
  if ("response" in session) return session.response;
  const other = request.nextUrl.searchParams.get("user");
  if (other !== null && !UUID.test(other)) return json({ error: "invalid" }, 400);
  let path: string | null | undefined;
  if (other && other !== session.userId) {
    const found = await session.supabase.rpc("partner_avatar_path", { p_user: other });
    path = found.error ? undefined : (found.data as string | null);
  } else {
    path = await currentPath(session);
  }
  if (path === undefined) return json({ error: "temporary" }, 503);
  if (!path) return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  const file = await session.supabase.storage.from(PHOTO_BUCKET).download(path);
  if (file.error) return json({ error: "temporary" }, 503);
  return photoResponse(file.data);
}

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return json({ error: "forbidden" }, 403);
  const session = await apiSession();
  if ("response" in session) return session.response;
  const { supabase, userId } = session;

  const body = await readJpeg(request);
  if ("response" in body) return body.response;

  const path = `${userId}/avatar-${Date.now()}.jpg`;
  const uploaded = await supabase.storage
    .from(PHOTO_BUCKET)
    .upload(path, body.bytes, { contentType: "image/jpeg" });
  if (uploaded.error) return json({ error: "temporary" }, 503);
  const saved = await supabase.from("profiles").update({ avatar_path: path }).eq("id", userId);
  if (saved.error) {
    await supabase.storage.from(PHOTO_BUCKET).remove([path]);
    return json({ error: "temporary" }, 503);
  }
  // As anteriores não ficam guardadas. Se falhar agora, saem na próxima troca.
  await removePhotos(supabase, userId, path);
  return json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  if (!sameOrigin(request)) return json({ error: "forbidden" }, 403);
  const session = await apiSession();
  if ("response" in session) return session.response;
  const { supabase, userId } = session;
  if (!(await removePhotos(supabase, userId))) return json({ error: "temporary" }, 503);
  const saved = await supabase.from("profiles").update({ avatar_path: null }).eq("id", userId);
  return saved.error ? json({ error: "temporary" }, 503) : json({ ok: true });
}
