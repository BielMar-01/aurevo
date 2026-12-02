import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { RECOVERY_COOKIE } from "@/lib/confirm";
import { createClient } from "@/lib/supabase/server";
import { NewPasswordForm } from "./new-password-form";

export const metadata: Metadata = {
  title: "Senha nova",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

/** Só abre para quem acabou de chegar pelo link de redefinição, com a sessão que ele criou. */
export default async function NewPasswordPage() {
  await connection();
  const supabase = await createClient();
  const recovering = (await cookies()).has(RECOVERY_COOKIE);
  const { data } = supabase ? await supabase.auth.getClaims() : { data: null };
  if (!recovering || !data?.claims) redirect("/entrar?aviso=link-invalido");
  return <NewPasswordForm />;
}
