"use server";

import { parseBRL } from "@aurevo/core";
import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { KIDS_COOKIE, KIDS_COOKIE_MAX_AGE, KIDS_PAIR_PATH } from "@/lib/kids-cookie";
import { createClient } from "@/lib/supabase/server";

export interface ActionResult {
  error?: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const GENERIC = "Não consegui salvar. Tente de novo.";
const MESSAGES: Record<string, string> = {
  consent_required: "Marque o consentimento para criar o perfil.",
  invalid_name: "Escreva um nome.",
  too_many_children: "A Família já tem o máximo de perfis de criança.",
  guardian_only: "Só Dono ou Responsável faz isso.",
  child_not_found: "Esse perfil não foi encontrado.",
  mission_not_found: "Essa missão não foi encontrada.",
  mission_not_pending: "Essa missão não está mais aguardando aprovação.",
  invalid_points: "Os pontos vão de 0 a 100.",
  insufficient_points: "Ainda não há pontos suficientes.",
  reward_not_found: "Essa recompensa não existe mais.",
  invalid_pin: "O PIN tem 4 números.",
  credit_not_found: "Esse crédito já foi marcado como pago.",
  invalid_cap: "O teto vai de 1 a 500 pontos por dia.",
  invalid_recurrence: "Escolha quando a missão vale.",
  device_not_found: "Esse aparelho já estava desligado.",
};

const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
const uuid = (form: FormData, name: string) => {
  const value = text(form, name);
  return UUID.test(value) ? value : null;
};
const INVALID: ActionResult = { error: "Confira os campos e tente de novo." };

async function session() {
  const supabase = await createClient();
  if (!supabase) redirect("/espacos");
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  return supabase;
}

/** Quem pode o quê é decidido nas funções do banco. */
async function call(name: string, args: Record<string, unknown>): Promise<ActionResult> {
  const supabase = await session();
  const { error } = await supabase.rpc(name, args);
  revalidatePath("/espacos/familia/kids");
  return error ? { error: MESSAGES[error.message] ?? GENERIC } : {};
}

export async function addChild(form: FormData): Promise<ActionResult> {
  const space = uuid(form, "space");
  if (!space) return INVALID;
  return call("add_child", {
    p_space: space,
    p_name: text(form, "name"),
    p_consent: form.get("consent") === "on",
  });
}

export async function removeChild(memberId: string): Promise<ActionResult> {
  return call("remove_child", { p_member: memberId });
}

/** Obrigação vale 0 pontos; extra, de 1 a 100. null quando o número não serve. */
function missionPoints(form: FormData) {
  if (text(form, "type") !== "extra") return 0;
  const points = Number(text(form, "points"));
  return Number.isInteger(points) && points >= 1 && points <= 100 ? points : null;
}
const BAD_POINTS: ActionResult = { error: "Numa missão extra, os pontos vão de 1 a 100." };

export async function createMission(form: FormData): Promise<ActionResult> {
  const operation = uuid(form, "operationId");
  const child = uuid(form, "child");
  const points = missionPoints(form);
  if (!operation || !child) return INVALID;
  if (points === null) return BAD_POINTS;
  return call("create_mission", {
    p_op: operation,
    p_member: child,
    p_title: text(form, "title"),
    p_points: points,
    p_recurrence: text(form, "recurrence"),
  });
}

export async function updateMission(form: FormData): Promise<ActionResult> {
  const mission = uuid(form, "mission");
  const points = missionPoints(form);
  if (!mission) return INVALID;
  if (points === null) return BAD_POINTS;
  return call("update_mission", {
    p_mission: mission,
    p_title: text(form, "title"),
    p_points: points,
    p_recurrence: text(form, "recurrence"),
  });
}

export async function setDailyCap(form: FormData): Promise<ActionResult> {
  const space = uuid(form, "space");
  const cap = Number(text(form, "cap"));
  if (!space) return INVALID;
  if (!Number.isInteger(cap)) return { error: MESSAGES.invalid_cap };
  return call("set_daily_point_cap", { p_space: space, p_cap: cap });
}

export interface Pairing {
  code: string;
  qr: string;
  /** Endereço para digitar o código à mão. */
  address: string;
}

export async function createPairing(memberId: string): Promise<{ pairing?: Pairing; error?: string }> {
  if (!UUID.test(memberId)) return INVALID;
  const supabase = await session();
  const { data, error } = await supabase.rpc("create_kids_pairing", { p_member: memberId });
  if (error) return { error: MESSAGES[error.message] ?? GENERIC };
  const requestHeaders = await headers();
  const host = requestHeaders.get("host") ?? "localhost";
  const protocol = requestHeaders.get("x-forwarded-proto") ?? "http";
  const code = String(data);
  // O código vai depois do "#", que não chega aos registros do servidor. O QR é feito aqui.
  const qr = await QRCode.toDataURL(`${protocol}://${host}${KIDS_PAIR_PATH}#${code}`, {
    margin: 2,
    width: 440,
    errorCorrectionLevel: "M",
  });
  return { pairing: { code, qr, address: `${host}${KIDS_PAIR_PATH}` } };
}

export async function revokeDevice(deviceId: string): Promise<ActionResult> {
  if (!UUID.test(deviceId)) return INVALID;
  return call("revoke_kids_device", { p_device: deviceId });
}

export async function deleteMission(id: string): Promise<ActionResult> {
  return call("delete_mission", { p_mission: id });
}

export async function approveMission(id: string, period: string): Promise<ActionResult> {
  return call("approve_mission", { p_mission: id, p_period: period });
}

export async function returnMission(id: string, period: string): Promise<ActionResult> {
  return call("return_mission", { p_mission: id, p_period: period });
}

export async function addReward(form: FormData): Promise<ActionResult> {
  const space = uuid(form, "space");
  const title = text(form, "title");
  const cost = Number(text(form, "cost"));
  const money = text(form, "money") ? parseBRL(text(form, "money")) : 0;
  if (!space || !title || title.length > 80) return INVALID;
  if (!Number.isInteger(cost) || cost < 1 || cost > 10_000) {
    return { error: "O preço vai de 1 a 10.000 pontos." };
  }
  if (money === null || money < 0 || money > 100_000_000) {
    return { error: "Escreva o valor assim: 5,00" };
  }
  const supabase = await session();
  const { error } = await supabase
    .from("rewards")
    .insert({ space_id: space, title, cost, money_cents: money });
  revalidatePath("/espacos/familia/kids");
  return error ? { error: GENERIC } : {};
}

export async function removeReward(id: string): Promise<ActionResult> {
  const supabase = await session();
  const { data, error } = await supabase
    .from("rewards")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .select("id");
  revalidatePath("/espacos/familia/kids");
  return error || data.length === 0 ? { error: GENERIC } : {};
}

export async function redeemReward(form: FormData): Promise<ActionResult> {
  const operation = uuid(form, "operationId");
  const child = uuid(form, "child");
  const reward = uuid(form, "reward");
  if (!operation || !child || !reward) return INVALID;
  return call("redeem_reward", { p_op: operation, p_member: child, p_reward: reward });
}

export async function markCreditPaid(entryId: string): Promise<ActionResult> {
  return call("mark_credit_paid", { p_entry: entryId });
}

export async function setKidsPin(form: FormData): Promise<ActionResult> {
  const pin = text(form, "pin");
  if (!/^\d{4}$/.test(pin)) return { error: MESSAGES.invalid_pin };
  if (pin !== text(form, "confirmation")) return { error: "Os dois PINs não são iguais." };
  return call("set_kids_pin", { p_pin: pin });
}

/** Trava o aparelho no modo criança. Só com PIN, senão não haveria como voltar. */
export async function enterKidsMode(memberId: string): Promise<ActionResult> {
  if (!UUID.test(memberId)) return INVALID;
  const supabase = await session();
  const [pin, child] = await Promise.all([
    supabase.rpc("has_kids_pin"),
    supabase.from("space_members").select("id").eq("id", memberId).eq("role", "dependent").maybeSingle(),
  ]);
  if (pin.error || child.error) return { error: GENERIC };
  if (!pin.data) return { error: "Antes, crie o PIN para voltar ao modo adulto." };
  if (!child.data) return { error: MESSAGES.child_not_found };

  (await cookies()).set(KIDS_COOKIE, memberId, {
    httpOnly: true,
    sameSite: "lax",
    secure: (await headers()).get("x-forwarded-proto") === "https",
    maxAge: KIDS_COOKIE_MAX_AGE,
    path: "/",
  });
  return {};
}
