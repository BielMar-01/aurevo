"use server";

import { isPasswordTooLong, isPlausibleEmail, isStrongPassword, LOGIN_FIELD_MAX } from "@aurevo/core";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export interface SecurityResult {
  error?: string;
  notice?: string;
}

const GENERIC = "Não consegui salvar. Tente de novo.";

async function session() {
  const supabase = await createClient();
  if (!supabase) redirect("/configuracoes");
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  return { supabase, claims: data.claims };
}

const text = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
};

/** Pede a senha de agora antes de trocar: um aparelho esquecido aberto não basta para trancar a pessoa fora. */
export async function changePassword(form: FormData): Promise<SecurityResult> {
  const current = text(form, "current");
  const password = text(form, "password");
  if (!current) return { error: "Escreva a senha de agora." };
  if (current.length > LOGIN_FIELD_MAX) return { error: "A senha de agora está errada." };
  if (isPasswordTooLong(password)) return { error: "A senha nova pode ter no máximo 72 caracteres." };
  if (!isStrongPassword(password)) return { error: "A senha nova ainda não cumpre todas as regras." };
  if (password !== text(form, "confirmation")) return { error: "As senhas novas não são iguais." };
  if (password === current) return { error: "A senha nova precisa ser diferente da de agora." };

  const { supabase, claims } = await session();
  const email = typeof claims.email === "string" ? claims.email : "";
  const check = await supabase.auth.signInWithPassword({ email, password: current });
  if (check.error) return { error: "A senha de agora está errada." };

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    return { error: error.code === "same_password" ? "A senha nova precisa ser diferente da de agora." : GENERIC };
  }
  // Os outros aparelhos precisam entrar de novo com a senha nova.
  await supabase.auth.signOut({ scope: "others" });
  return { notice: "Senha trocada. Os outros aparelhos vão pedir a senha nova." };
}

/** O e-mail só muda depois que a pessoa confirma pelo link enviado ao endereço novo. */
export async function changeEmail(form: FormData): Promise<SecurityResult> {
  const email = text(form, "email").trim().toLowerCase();
  if (!isPlausibleEmail(email)) return { error: "Escreva um e-mail válido." };
  const { supabase, claims } = await session();
  if (email === String(claims.email ?? "").toLowerCase()) return { error: "Esse já é o seu e-mail." };
  const { error } = await supabase.auth.updateUser({ email });
  if (error) {
    return { error: error.code === "email_exists" ? "Esse e-mail já está em uso." : GENERIC };
  }
  return { notice: "Enviamos um link de confirmação. O e-mail só muda depois que você abri-lo." };
}

export interface TwoFactorStart {
  error?: string;
  factorId?: string;
  /** O QR code, como imagem pronta. */
  qr?: string;
  /** O mesmo segredo, escrito, para quem não consegue ler o QR. */
  secret?: string;
}

/** Começa a ligar o aplicativo de códigos. Um começo abandonado antes é descartado. */
export async function startTwoFactor(): Promise<TwoFactorStart> {
  const { supabase } = await session();
  const factors = await supabase.auth.mfa.listFactors();
  if (factors.error) return { error: GENERIC };
  for (const factor of factors.data.all.filter((f) => f.status === "unverified")) {
    await supabase.auth.mfa.unenroll({ factorId: factor.id });
  }
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "Aplicativo de códigos" });
  if (error || !data) return { error: GENERIC };
  return { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
}

export async function confirmTwoFactor(factorId: string, code: string): Promise<SecurityResult> {
  if (!/^\d{6}$/.test(code.trim())) return { error: "O código tem 6 números." };
  const { supabase } = await session();
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: code.trim() });
  if (error) return { error: "Código incorreto. Confira o aplicativo e tente de novo." };
  revalidatePath("/configuracoes/seguranca");
  return { notice: "Verificação em duas etapas ligada." };
}

export async function removeTwoFactor(factorId: string): Promise<SecurityResult> {
  const { supabase } = await session();
  const { error } = await supabase.auth.mfa.unenroll({ factorId });
  if (error) return { error: "Para desligar, confirme antes com um código do aplicativo (entre de novo e verifique)." };
  revalidatePath("/configuracoes/seguranca");
  return { notice: "Verificação em duas etapas desligada." };
}
