import { NextResponse, type NextRequest } from "next/server";
import { RECOVERY_COOKIE, RECOVERY_SECONDS } from "@/lib/confirm";
import { afterSignInPath } from "@/lib/server/invite";
import { createClient } from "@/lib/supabase/server";

/** Destino do link de confirmação de e-mail. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const supabase = await createClient();

  if (code && supabase) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // O modelo padrão do Supabase de redefinição volta por aqui.
      if (request.nextUrl.searchParams.get("proximo") === "redefinir") {
        const response = NextResponse.redirect(new URL("/redefinir-senha", request.url));
        response.cookies.set(RECOVERY_COOKIE, "1", {
          httpOnly: true,
          sameSite: "lax",
          secure: request.nextUrl.protocol === "https:",
          maxAge: RECOVERY_SECONDS,
          path: "/",
        });
        return response;
      }
      return NextResponse.redirect(new URL(await afterSignInPath(), request.url));
    }
  }

  return NextResponse.redirect(new URL("/entrar?aviso=link-invalido", request.url));
}
