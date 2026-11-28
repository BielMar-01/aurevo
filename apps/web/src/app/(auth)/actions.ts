"use server";

import { isStrongPassword } from "@aurevo/core";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { KIDS_COOKIE } from "@/lib/kids-cookie";
import { afterSignInPath } from "@/lib/server/invite";
import { createClient } from "@/lib/supabase/server";

export interface AuthState {
  error?: string;
  notice?: string;
  /** Devolvidos para o formulário não perder o que foi digitado. */
  name?: string;
  email?: string;
}

const UNAVAILABLE = "Contas ainda não estão disponíveis neste ambiente.";

function field(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

export async function signIn(_: AuthState, form: FormData): Promise<AuthState> {
  const email = field(form, "email").trim();
  const supabase = await createClient();
  if (!supabase) return { error: UNAVAILABLE, email };

  const { error } = await supabase.auth.signInWithPassword({
    email,
    password: field(form, "password"),
  });
  if (error) {
    return { error: "Não consegui entrar. Confira o e-mail e a senha.", email };
  }
  // Quem digitou a senha é o adulto: o modo criança deixa de valer.
  (await cookies()).delete(KIDS_COOKIE);
  redirect(await afterSignInPath());
}

export async function signUp(_: AuthState, form: FormData): Promise<AuthState> {
  const name = field(form, "name").trim();
  const email = field(form, "email").trim();
  const password = field(form, "password");
  const typed = { name, email };

  if (!name || name.length > 80) return { ...typed, error: "Informe seu nome." };
  if (!isStrongPassword(password)) {
    return { ...typed, error: "A senha ainda não cumpre todas as regras." };
  }
  if (password !== field(form, "confirmation")) {
    return { ...typed, error: "As senhas não são iguais." };
  }

  const supabase = await createClient();
  if (!supabase) return { ...typed, error: UNAVAILABLE };

  // O Supabase só aceita destinos cadastrados em Authentication > URL Configuration.
  const origin = (await headers()).get("origin");
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { display_name: name },
      emailRedirectTo: origin ? `${origin}/auth/callback` : undefined,
    },
  });
  if (error) return { ...typed, error: "Não consegui criar a conta. Tente de novo." };
  if (data.session) redirect(await afterSignInPath());

  // A mesma resposta para e-mail novo ou já cadastrado.
  return { notice: "Enviamos um link de confirmação para o seu e-mail." };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase?.auth.signOut();
  (await cookies()).delete(KIDS_COOKIE);
  redirect("/entrar");
}
