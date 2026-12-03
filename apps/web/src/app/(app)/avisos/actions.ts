"use server";

import { isPushEndpoint, NOTIFICATION_KINDS, type NotificationKind } from "@aurevo/core";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { sendPush, vapidKeys } from "@/lib/server/push";
import { createClient } from "@/lib/supabase/server";

export interface ActionResult {
  error?: string;
}

const GENERIC = "Não consegui salvar. Tente de novo.";
const UNSUPPORTED = "Este navegador usa um serviço de avisos que a Aurevo ainda não aceita.";

async function session() {
  const supabase = await createClient();
  if (!supabase) redirect("/hoje");
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  return { supabase, userId: data.claims.sub };
}

export interface DeviceSubscription {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export async function saveDevice(device: DeviceSubscription): Promise<ActionResult> {
  if (!isPushEndpoint(String(device?.endpoint))) return { error: UNSUPPORTED };
  const { supabase } = await session();
  const { error } = await supabase.rpc("save_push_subscription", {
    p_endpoint: device.endpoint,
    p_p256dh: String(device.p256dh),
    p_auth: String(device.auth),
  });
  return error ? { error: GENERIC } : {};
}

export async function forgetDevice(endpoint: string): Promise<ActionResult> {
  const { supabase } = await session();
  const { error } = await supabase.from("push_subscriptions").delete().eq("endpoint", String(endpoint));
  return error ? { error: GENERIC } : {};
}

/** Vai só para este aparelho, na hora: serve para conferir se os avisos chegam. */
export async function sendTestNotification(endpoint: string): Promise<ActionResult> {
  const { supabase } = await session();
  const keys = vapidKeys();
  if (!keys) return { error: "Os avisos ainda não estão configurados." };
  const { data, error } = await supabase
    .from("push_subscriptions")
    .select("endpoint, p256dh, auth")
    .eq("endpoint", String(endpoint))
    .maybeSingle();
  if (error || !data) return { error: "Este aparelho não está ativado. Ative de novo." };
  const result = await sendPush(keys, data, {
    title: "Aurevo",
    body: "Aviso de teste: os avisos estão chegando neste aparelho.",
    url: "/avisos",
    tag: "teste",
  });
  if (result === "gone") {
    await supabase.from("push_subscriptions").delete().eq("endpoint", data.endpoint);
    return { error: "Este aparelho deixou de receber. Ative de novo." };
  }
  return result === "sent" ? {} : { error: "Não consegui enviar agora. Tente de novo em instantes." };
}

export async function saveNotificationSettings(form: FormData): Promise<ActionResult> {
  const hour = (name: string) => {
    const value = Number(form.get(name));
    return Number.isInteger(value) && value >= 0 && value <= 23 ? value : null;
  };
  const hours = {
    quiet_start: hour("quietStart"),
    quiet_end: hour("quietEnd"),
    reminder_hour: hour("reminderHour"),
    habit_hour: hour("habitHour"),
    weekly_hour: hour("weeklyHour"),
  };
  const weeklyDay = Number(form.get("weeklyDay"));
  if (Object.values(hours).includes(null) || !Number.isInteger(weeklyDay) || weeklyDay < 0 || weeklyDay > 6) {
    return { error: "Confira os horários." };
  }
  const dayRaw = String(form.get("daySummaryHour") ?? "");
  const daySummary = dayRaw === "" ? null : Number(dayRaw);
  if (daySummary !== null && !(Number.isInteger(daySummary) && daySummary >= 0 && daySummary <= 23)) {
    return { error: "Confira os horários." };
  }
  const wanted = new Set(form.getAll("kind").map(String));
  const { supabase, userId } = await session();
  const { error } = await supabase.from("notification_settings").upsert({
    user_id: userId,
    enabled: form.get("enabled") === "on",
    show_values: form.get("showValues") === "on",
    weekly_day: weeklyDay,
    day_summary_hour: daySummary,
    types_off: (Object.keys(NOTIFICATION_KINDS) as NotificationKind[]).filter((k) => !wanted.has(k)),
    ...hours,
  });
  revalidatePath("/avisos");
  return error ? { error: GENERIC } : {};
}
