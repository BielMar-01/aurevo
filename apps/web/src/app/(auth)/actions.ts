"use server";

import { isPasswordTooLong, isPlausibleEmail, isStrongPassword, LOGIN_FIELD_MAX } from "@aurevo/core";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { isConfirmType, RECOVERY_COOKIE, RECOVERY_SECONDS } from "@/lib/confirm";
import { KIDS_COOKIE } from "@/lib/kids-cookie";
import { isAdmin } from "@/lib/server/admin";
import { afterSignInPath } from "@/lib/server/invite";
import { createClient } from "@/lib/supabase/server";

export interface AuthState {
  error?: string;
  notice?: string;
  /** Devolvidos para o formulário não perder o que foi digitado. */
  name?: string;
  email?: string;
}

/**
 * O destino depois de entrar. Com a verificação em duas etapas ligada, passa antes pelo código: um
 * redirect dentro de uma ação não passa pelo proxy, então a conferência precisa estar aqui.
 */
async function landingAfterSignIn(supabase: NonNullable<Awaited<ReturnType<typeof createClient>>>): Promise<string> {
  let path = await afterSignInPath();
  // Quem administra o app entra direto no painel; o aplicativo continua a um toque dali.
  if (path === "/hoje" && (await isAdmin(supabase))) path = "/admin";
  const { data } = await supabase.auth.getUser();
  const needsCode = data.user?.factors?.some((factor) => factor.factor_type === "totp" && factor.status === "verified");
  return needsCode ? `/verificar?proximo=${encodeURIComponent(path)}` : path;
}

const UNAVAILABLE = "Contas ainda não estão disponíveis neste ambiente.";

function field(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

export async function signIn(_: AuthState, form: FormData): Promise<AuthState> {
  const email = field(form, "email").trim();
  const password = field(form, "password");
  // Um texto gigante nem chega ao serviço de contas; a resposta é a mesma de uma senha errada.
  if (email.length > LOGIN_FIELD_MAX || password.length > LOGIN_FIELD_MAX) {
    return { error: "Não consegui entrar. Confira o e-mail e a senha.", email: email.slice(0, LOGIN_FIELD_MAX) };
  }
  const supabase = await createClient();
  if (!supabase) return { error: UNAVAILABLE, email };

  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return { error: "Não consegui entrar. Confira o e-mail e a senha.", email };
  }
  // Quem digitou a senha é o adulto: o modo criança deixa de valer.
  (await cookies()).delete(KIDS_COOKIE);
  redirect(await landingAfterSignIn(supabase));
}

export async function signUp(_: AuthState, form: FormData): Promise<AuthState> {
  const name = field(form, "name").trim();
  const email = field(form, "email").trim();
  const password = field(form, "password");
  const typed = { name, email };

  if (!name || name.length > 80) return { ...typed, error: "Informe seu nome." };
  if (!isPlausibleEmail(email)) return { ...typed, email: email.slice(0, 254), error: "Escreva um e-mail válido." };
  if (isPasswordTooLong(password)) return { ...typed, error: "A senha pode ter no máximo 72 caracteres." };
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
  // Sem confirmação de e-mail no Supabase, a conta já nasce com sessão e a pessoa entra direto.
  if (data.session) redirect(await afterSignInPath());

  // Sem sessão: e-mail que já tem conta (o Supabase responde igual, para não revelar quem tem) ou
  // confirmação ainda ligada. Com a senha certa, entrar resolve os dois; senão, a resposta é neutra.
  const login = await supabase.auth.signInWithPassword({ email, password });
  if (!login.error) {
    (await cookies()).delete(KIDS_COOKIE);
    redirect(await landingAfterSignIn(supabase));
  }
  return {
    ...typed,
    notice: "Se este e-mail ainda não tinha conta, ela foi criada. Entre com a sua senha; se já tinha, use “Esqueci minha senha”.",
  };
}

/** A resposta é a mesma para e-mail com conta ou sem: ninguém descobre quem tem conta. */
export async function requestPasswordReset(_: AuthState, form: FormData): Promise<AuthState> {
  const email = field(form, "email").trim().toLowerCase();
  if (!isPlausibleEmail(email)) {
    return { error: "Escreva um e-mail válido.", email };
  }
  const supabase = await createClient();
  if (!supabase) return { error: UNAVAILABLE, email };

  // Com o modelo de e-mail da Aurevo o link já vem pronto; este destino vale para o modelo padrão.
  const origin = (await headers()).get("origin");
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: origin ? `${origin}/auth/callback?proximo=redefinir` : undefined,
  });
  // Falha de envio ou limite de e-mails não muda a resposta: não revela nada de ninguém.
  return {
    notice: "Se esse e-mail tiver conta, enviamos agora um link para criar uma senha nova.",
  };
}

/** Gasta o código do e-mail só quando a pessoa toca no botão, e leva para o lugar certo. */
export async function confirmLink(_: AuthState, form: FormData): Promise<AuthState> {
  const type = field(form, "type");
  const tokenHash = field(form, "token_hash");
  if (!isConfirmType(type) || !/^[\w-]{10,200}$/.test(tokenHash)) {
    redirect("/entrar?aviso=link-invalido");
  }
  const supabase = await createClient();
  if (!supabase) return { error: UNAVAILABLE };

  const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
  if (error) redirect("/entrar?aviso=link-invalido");

  if (type === "recovery") {
    // A tela de senha nova só abre com este sinal, que dura pouco.
    (await cookies()).set(RECOVERY_COOKIE, "1", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: RECOVERY_SECONDS,
      path: "/",
    });
    redirect("/redefinir-senha");
  }
  if (type === "email_change") redirect("/configuracoes/conta");
  redirect(await landingAfterSignIn(supabase));
}

export async function setNewPassword(_: AuthState, form: FormData): Promise<AuthState> {
  const password = field(form, "password");
  if (isPasswordTooLong(password)) return { error: "A senha pode ter no máximo 72 caracteres." };
  if (!isStrongPassword(password)) return { error: "A senha ainda não cumpre todas as regras." };
  if (password !== field(form, "confirmation")) return { error: "As senhas não são iguais." };

  const supabase = await createClient();
  if (!supabase) return { error: UNAVAILABLE };
  const jar = await cookies();
  if (!jar.has(RECOVERY_COOKIE)) redirect("/entrar?aviso=link-invalido");

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    return {
      error:
        error.code === "same_password"
          ? "A senha nova precisa ser diferente da anterior."
          : "Não consegui salvar a senha. Tente de novo ou peça outro link.",
    };
  }
  jar.delete(RECOVERY_COOKIE);
  // Quem tinha a senha antiga em outro aparelho precisa entrar de novo.
  await supabase.auth.signOut({ scope: "others" });
  redirect(await landingAfterSignIn(supabase));
}

export async function signOut() {
  const supabase = await createClient();
  await supabase?.auth.signOut();
  (await cookies()).delete(KIDS_COOKIE);
  redirect("/entrar");
}
