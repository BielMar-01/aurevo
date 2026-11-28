import { NextResponse, type NextRequest } from "next/server";
import { afterSignInPath } from "@/lib/server/invite";
import { createClient } from "@/lib/supabase/server";

/** Destino do link de confirmação de e-mail. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const supabase = await createClient();

  if (code && supabase) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(await afterSignInPath(), request.url));
  }

  return NextResponse.redirect(new URL("/entrar?aviso=link-invalido", request.url));
}
