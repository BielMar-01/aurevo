"use server";

import { cookies, headers } from "next/headers";
import { KIDS_COOKIE_MAX_AGE, KIDS_DEVICE_COOKIE } from "@/lib/kids-cookie";
import { createClient } from "@/lib/supabase/server";

export interface ActionResult {
  error?: string;
}

const MESSAGES: Record<string, string> = {
  pairing_invalid: "Este código não vale. Ele funciona uma vez só e por 10 minutos: peça um novo.",
  too_many_devices: "Esta criança já tem 5 aparelhos. Desligue um deles no Modo Kids.",
};

export async function pairDevice(form: FormData): Promise<ActionResult> {
  const code = String(form.get("code") ?? "").slice(0, 40);
  const supabase = await createClient();
  if (!supabase) return { error: "Não consegui conectar. Tente de novo." };
  // Nunca por cima de uma conta aberta: o aparelho da criança não guarda nada de adulto.
  const { data: session } = await supabase.auth.getClaims();
  if (session?.claims) return { error: "Saia da conta neste aparelho antes de conectar." };

  const { data, error } = await supabase.rpc("pair_kids_device", { p_code: code });
  if (error) return { error: MESSAGES[error.message] ?? "Não consegui conectar. Tente de novo." };

  (await cookies()).set(KIDS_DEVICE_COOKIE, String(data), {
    httpOnly: true,
    sameSite: "lax",
    secure: (await headers()).get("x-forwarded-proto") === "https",
    maxAge: KIDS_COOKIE_MAX_AGE,
    path: "/",
  });
  return {};
}
