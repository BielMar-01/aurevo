import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseEnv } from "@/lib/supabase/env";

const AUTH_PAGES = ["/entrar", "/cadastrar"];

/** Renova a sessão e protege as telas. O acesso aos dados é garantido pela RLS no banco. */
export async function proxy(request: NextRequest) {
  const env = supabaseEnv();
  let response = NextResponse.next({ request });
  if (!env) return response;

  const supabase = createServerClient(env.url, env.key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(items, headers) {
        for (const { name, value } of items) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of items) response.cookies.set(name, value, options);
        for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const { pathname } = request.nextUrl;
  const isAuthPage = AUTH_PAGES.includes(pathname);
  const signedIn = Boolean(data?.claims);

  if (signedIn === isAuthPage) {
    const redirect = NextResponse.redirect(new URL(signedIn ? "/hoje" : "/entrar", request.url));
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  }

  return response;
}

export const config = {
  // Ficam de fora: arquivos estáticos, ícones, manifest, service worker, a tela sem conexão,
  // o retorno do e-mail e a API (que responde 401 em vez de redirecionar).
  matcher: ["/((?!_next/|api/|auth/|offline$|sw\\.js|icons/|icon\\.svg|apple-icon|manifest\\.webmanifest|favicon\\.ico).*)"],
};
