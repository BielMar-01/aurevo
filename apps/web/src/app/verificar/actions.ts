"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export interface VerifyState {
  error?: string;
}

const SAFE = /^\/[A-Za-z0-9/_-]*$/;

export async function verifyCode(_: VerifyState, form: FormData): Promise<VerifyState> {
  const code = String(form.get("code") ?? "").trim();
  const requested = String(form.get("next") ?? "");
  const next = SAFE.test(requested) && !requested.startsWith("//") ? requested : "/hoje";
  if (!/^\d{6}$/.test(code)) return { error: "O código tem 6 números." };
  const supabase = await createClient();
  if (!supabase) redirect("/entrar");
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  const factors = await supabase.auth.mfa.listFactors();
  const factor = factors.data?.totp.find((f) => f.status === "verified");
  if (!factor) redirect(next);
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
  if (error) return { error: "Código incorreto. Confira o aplicativo e tente de novo." };
  redirect(next);
}
