import { kidsSyncSchema, type KidsOperation, type KidsResponse, type KidsSnapshot } from "@aurevo/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { KIDS_COOKIE, KIDS_DEVICE_COOKIE } from "@/lib/kids-cookie";
import { json, sameOrigin } from "@/lib/server/api";
import { loadSharedSpaces } from "@/lib/server/couple";
import { loadKids, snapshotOf } from "@/lib/server/kids";
import { createClient } from "@/lib/supabase/server";

/** Recusas que não adianta reenviar. */
const FINAL = new Set(["mission_not_found", "mission_expired"]);

/** Quem está pedindo: o aparelho da criança ou o do responsável travado num perfil. */
interface Source {
  mode: KidsResponse["mode"];
  childId: string;
  read: () => Promise<KidsSnapshot>;
  /** Mensagem de erro do banco, ou null quando gravou. */
  submit: (op: KidsOperation) => Promise<string | null>;
}

class Stop {
  constructor(readonly response: Response) {}
}

async function deviceSource(supabase: SupabaseClient, token: string): Promise<Source> {
  const revoked = async () => {
    (await cookies()).delete(KIDS_DEVICE_COOKIE);
    return new Stop(json({ error: "device_revoked" }, 410));
  };
  const read = async () => {
    const { data, error } = await supabase.rpc("kids_device_state", { p_token: token });
    if (error?.message === "device_revoked") throw await revoked();
    if (error) throw new Stop(json({ error: "temporary" }, 503));
    return data as KidsSnapshot;
  };
  const first = await read();
  let fresh: KidsSnapshot | null = first;
  return {
    mode: "device",
    childId: first.childId,
    // A primeira leitura serve se nada foi gravado depois dela.
    read: async () => fresh ?? read(),
    submit: async (op) => {
      fresh = null;
      const { error } = await supabase.rpc("kids_device_submit", {
        p_token: token,
        p_mission: op.missionId,
        p_done: op.done,
        p_day: op.day,
        p_marked_at: op.markedAt,
      });
      if (error?.message === "device_revoked") throw await revoked();
      return error?.message ?? null;
    },
  };
}

async function guardianSource(supabase: SupabaseClient, childId: string): Promise<Source> {
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) throw new Stop(json({ error: "unauthenticated" }, 401));
  const { family } = await loadSharedSpaces(supabase, data.claims.sub);
  const child = family?.isGuardian ? family.children.find((c) => c.memberId === childId) : undefined;
  // Perfil removido ou a pessoa deixou de ser responsável: só um adulto destrava.
  if (!family || !child) throw new Stop(json({ error: "child_unavailable" }, 409));
  return {
    mode: "guardian",
    childId,
    read: async () => snapshotOf(await loadKids(supabase, family), child),
    submit: async (op) => {
      // A criança só marca as próprias missões: as do perfil em que o aparelho está travado.
      const mission = await supabase
        .from("items")
        .select("data")
        .eq("id", op.missionId)
        .eq("kind", "kid_mission")
        .maybeSingle();
      if (mission.error) return "temporary";
      if (mission.data?.data.member_id !== childId) return "mission_not_found";
      const { error } = await supabase.rpc("submit_mission", {
        p_mission: op.missionId,
        p_done: op.done,
        p_day: op.day,
        p_marked_at: op.markedAt,
      });
      return error?.message ?? null;
    },
  };
}

async function source(): Promise<Source> {
  const supabase = await createClient();
  if (!supabase) throw new Stop(json({ error: "unavailable" }, 503));
  const jar = await cookies();
  const token = jar.get(KIDS_DEVICE_COOKIE)?.value;
  if (token) return deviceSource(supabase, token);
  const child = jar.get(KIDS_COOKIE)?.value;
  if (!child) throw new Stop(json({ error: "not_kids" }, 403));
  return guardianSource(supabase, child);
}

async function respond(work: () => Promise<Response>) {
  try {
    return await work();
  } catch (error) {
    if (error instanceof Stop) return error.response;
    return json({ error: "temporary" }, 503);
  }
}

export async function GET() {
  return respond(async () => {
    const from = await source();
    const body: KidsResponse = { mode: from.mode, snapshot: await from.read(), handled: [], rejected: 0 };
    return json(body);
  });
}

/** Recebe o que a criança marcou, em ordem. Reenviar não marca duas vezes. */
export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return json({ error: "forbidden" }, 403);
  const parsed = kidsSyncSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: "invalid_request" }, 400);

  return respond(async () => {
    const from = await source();
    // O que foi marcado em outro perfil não pode cair neste.
    if (parsed.data.childId !== from.childId) return json({ error: "other_child" }, 409);

    const handled: string[] = [];
    let rejected = 0;
    for (const op of parsed.data.operations) {
      const failure = await from.submit(op);
      // Para na primeira falha passageira, para não aplicar fora de ordem.
      if (failure && !FINAL.has(failure)) break;
      if (failure) rejected++;
      handled.push(op.id);
    }
    const body: KidsResponse = { mode: from.mode, snapshot: await from.read(), handled, rejected };
    return json(body);
  });
}
